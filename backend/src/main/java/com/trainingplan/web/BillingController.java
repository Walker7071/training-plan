package com.trainingplan.web;

import com.trainingplan.security.AuthUser;
import com.trainingplan.service.BillingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/billing")
@RequiredArgsConstructor
public class BillingController {
    private final BillingService billing;

    @GetMapping
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public BillingService.BillingDto status(@AuthenticationPrincipal AuthUser me) {
        return billing.status(me);
    }

    @PostMapping("/checkout")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public Map<String, String> checkout(@AuthenticationPrincipal AuthUser me) {
        return Map.of("url", billing.checkoutUrl(me));
    }

    @PostMapping("/portal")
    @PreAuthorize("hasAnyRole('TRAINER','ADMIN')")
    public Map<String, String> portal(@AuthenticationPrincipal AuthUser me) {
        return Map.of("url", billing.portalUrl(me));
    }

    /** Public, but protected by the Stripe signature (Stripe-Signature header). */
    @PostMapping("/webhook")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void webhook(@RequestBody String payload, @RequestHeader(value = "Stripe-Signature", required = false) String signature) {
        billing.handleWebhook(payload, signature);
    }
}
