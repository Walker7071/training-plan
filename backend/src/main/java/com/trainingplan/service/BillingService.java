package com.trainingplan.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.stripe.Stripe;
import com.stripe.exception.StripeException;
import com.stripe.model.Customer;
import com.stripe.model.checkout.Session;
import com.stripe.param.CustomerCreateParams;
import com.stripe.param.billingportal.SessionCreateParams;
import com.trainingplan.config.AppProperties;
import com.trainingplan.domain.BillingAccount;
import com.trainingplan.domain.InvitationStatus;
import com.trainingplan.domain.Role;
import com.trainingplan.domain.User;
import com.trainingplan.repo.BillingAccountRepository;
import com.trainingplan.repo.TrainerClientRepository;
import com.trainingplan.repo.UserRepository;
import com.trainingplan.security.AuthUser;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HexFormat;

/**
 * Plan PRO dla trenerów (Stripe Checkout + Customer Portal). Cała funkcja jest wyłączona, dopóki nie ustawiono
 * STRIPE_SECRET_KEY – wtedy trenerzy nie mają limitu podopiecznych. Stan subskrypcji pochodzi wyłącznie z webhooków
 * podpisanych przez Stripe, nigdy z przekierowania przeglądarki.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class BillingService {
    public record BillingDto(boolean enabled, String plan, String status, Integer clientLimit, long usedSlots, Instant currentPeriodEnd) {}

    private static final long SIGNATURE_TOLERANCE_SECONDS = 300;

    private final AppProperties props;
    private final BillingAccountRepository accounts;
    private final UserRepository users;
    private final TrainerClientRepository relations;
    private final ObjectMapper mapper;

    @Transactional(readOnly = true)
    public BillingDto status(AuthUser me) {
        long used = relations.countByTrainerIdAndStatusIn(me.id(), EnumSet.of(InvitationStatus.ACTIVE, InvitationStatus.PENDING));
        BillingAccount acc = accounts.findById(me.id()).orElse(null);
        boolean pro = isPro(me, acc);
        Integer limit = !props.billing().enabled() || pro ? null : props.billing().freeClientLimit();
        return new BillingDto(props.billing().enabled(), pro ? "PRO" : "FREE", acc == null ? "none" : acc.getStatus(), limit, used,
                acc == null ? null : acc.getCurrentPeriodEnd());
    }

    /** Rzuca 402, gdy trener na planie FREE przekroczyłby limit podopiecznych. */
    @Transactional(readOnly = true)
    public void requireCapacity(AuthUser trainer, long usedSlots) {
        if (!props.billing().enabled() || trainer.role() == Role.ADMIN) return;
        if (isPro(trainer, accounts.findById(trainer.id()).orElse(null))) return;
        if (usedSlots >= props.billing().freeClientLimit()) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED,
                    "Plan darmowy obejmuje maksymalnie " + props.billing().freeClientLimit() + " podopiecznych. Przejdź na plan PRO, aby zapraszać kolejnych.");
        }
    }

    private boolean isPro(AuthUser me, BillingAccount acc) {
        return me.role() == Role.ADMIN || (acc != null && acc.isPro());
    }

    @Transactional
    public String checkoutUrl(AuthUser me) {
        requireEnabled();
        if (props.billing().stripePriceId() == null || props.billing().stripePriceId().isBlank()) {
            throw ApiException.badRequest("Brak skonfigurowanego cennika (STRIPE_PRICE_ID)");
        }
        try {
            Stripe.apiKey = props.billing().stripeSecretKey();
            String customerId = customerFor(me);
            Session session = Session.create(com.stripe.param.checkout.SessionCreateParams.builder()
                    .setMode(com.stripe.param.checkout.SessionCreateParams.Mode.SUBSCRIPTION)
                    .setCustomer(customerId)
                    .addLineItem(com.stripe.param.checkout.SessionCreateParams.LineItem.builder()
                            .setPrice(props.billing().stripePriceId()).setQuantity(1L).build())
                    .setSuccessUrl(props.publicUrl() + "/billing?status=success")
                    .setCancelUrl(props.publicUrl() + "/billing?status=cancelled")
                    .build());
            return session.getUrl();
        } catch (StripeException e) {
            log.warn("Stripe checkout nie powiódł się: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Nie udało się połączyć z operatorem płatności");
        }
    }

    @Transactional
    public String portalUrl(AuthUser me) {
        requireEnabled();
        BillingAccount acc = accounts.findById(me.id()).orElse(null);
        if (acc == null || acc.getStripeCustomerId() == null) throw ApiException.badRequest("Nie masz jeszcze subskrypcji");
        try {
            Stripe.apiKey = props.billing().stripeSecretKey();
            return com.stripe.model.billingportal.Session.create(SessionCreateParams.builder()
                    .setCustomer(acc.getStripeCustomerId()).setReturnUrl(props.publicUrl() + "/billing").build()).getUrl();
        } catch (StripeException e) {
            log.warn("Stripe portal nie powiódł się: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Nie udało się połączyć z operatorem płatności");
        }
    }

    private String customerFor(AuthUser me) throws StripeException {
        BillingAccount acc = accounts.findById(me.id()).orElseGet(() -> {
            BillingAccount a = new BillingAccount();
            a.setUserId(me.id());
            return a;
        });
        if (acc.getStripeCustomerId() == null) {
            User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("Użytkownik"));
            Customer c = Customer.create(CustomerCreateParams.builder().setEmail(u.getEmail()).setName(u.getDisplayName())
                    .putMetadata("userId", String.valueOf(u.getId())).build());
            acc.setStripeCustomerId(c.getId());
            accounts.save(acc);
        }
        return acc.getStripeCustomerId();
    }

    // ───────────── webhook ─────────────

    /** Weryfikuje podpis Stripe (HMAC-SHA256 z tolerancją czasu) i aktualizuje stan subskrypcji. */
    @Transactional
    public void handleWebhook(String payload, String signatureHeader) {
        requireEnabled();
        String secret = props.billing().stripeWebhookSecret();
        if (secret == null || secret.isBlank() || !verifySignature(payload, signatureHeader, secret, Instant.now().getEpochSecond())) {
            throw ApiException.badRequest("Nieprawidłowy podpis webhooka");
        }
        try {
            JsonNode event = mapper.readTree(payload);
            String type = event.path("type").asText();
            JsonNode obj = event.path("data").path("object");
            switch (type) {
                case "customer.subscription.created", "customer.subscription.updated" -> applySubscription(obj, obj.path("status").asText());
                case "customer.subscription.deleted" -> applySubscription(obj, "canceled");
                default -> log.debug("Pominięto zdarzenie Stripe {}", type);
            }
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw ApiException.badRequest("Nieprawidłowe dane zdarzenia");
        }
    }

    private void applySubscription(JsonNode sub, String status) {
        String customerId = sub.path("customer").asText(null);
        if (customerId == null) return;
        accounts.findByStripeCustomerId(customerId).ifPresentOrElse(acc -> {
            acc.setStatus(status);
            acc.setStripeSubscriptionId(sub.path("id").asText(null));
            long end = sub.path("current_period_end").asLong(0);
            acc.setCurrentPeriodEnd(end > 0 ? Instant.ofEpochSecond(end) : null);
            acc.setUpdatedAt(Instant.now());
        }, () -> log.warn("Webhook Stripe dla nieznanego klienta {}", customerId));
    }

    static boolean verifySignature(String payload, String header, String secret, long nowEpochSeconds) {
        if (header == null) return false;
        long timestamp = -1;
        java.util.List<String> signatures = new java.util.ArrayList<>();
        for (String part : header.split(",")) {
            String[] kv = part.trim().split("=", 2);
            if (kv.length != 2) continue;
            if (kv[0].equals("t")) {
                try {
                    timestamp = Long.parseLong(kv[1]);
                } catch (NumberFormatException e) {
                    return false;
                }
            } else if (kv[0].equals("v1")) {
                signatures.add(kv[1]);
            }
        }
        if (timestamp < 0 || signatures.isEmpty() || Math.abs(nowEpochSeconds - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String expected = HexFormat.of().formatHex(mac.doFinal((timestamp + "." + payload).getBytes(StandardCharsets.UTF_8)));
            for (String s : signatures) {
                if (MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), s.getBytes(StandardCharsets.UTF_8))) return true;
            }
            return false;
        } catch (java.security.GeneralSecurityException e) {
            return false;
        }
    }

    private void requireEnabled() {
        if (!props.billing().enabled()) throw ApiException.badRequest("Płatności nie są włączone");
    }
}
