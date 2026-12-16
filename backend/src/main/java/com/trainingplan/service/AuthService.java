package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.config.AppProperties;
import com.trainingplan.domain.*;
import com.trainingplan.dto.AuthDtos.*;
import com.trainingplan.infra.AuditService;
import com.trainingplan.infra.MailService;
import com.trainingplan.repo.OneTimeTokenRepository;
import com.trainingplan.repo.RefreshTokenRepository;
import com.trainingplan.repo.UserRepository;
import com.trainingplan.security.AuthUser;
import com.trainingplan.security.JwtService;
import com.trainingplan.web.ApiException;
import io.micrometer.core.instrument.MeterRegistry;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;

@Service
@RequiredArgsConstructor
public class AuthService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Duration VERIFY_TTL = Duration.ofDays(2);
    private static final Duration RESET_TTL = Duration.ofHours(1);

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final OneTimeTokenRepository oneTime;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AppProperties props;
    private final MailService mail;
    private final AuditService audit;
    private final MeterRegistry metrics;

    /** bcrypt hash of a "non-existent" account – equalizes response time so as not to reveal whether an e-mail is in the database. */
    private volatile String dummyHash;

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (users.existsByEmailIgnoreCase(req.email())) {
            throw ApiException.conflict(I18n.t("An account with this e-mail address already exists"));
        }
        User u = new User();
        u.setEmail(req.email().trim().toLowerCase());
        u.setPasswordHash(encoder.encode(req.password()));
        u.setDisplayName(req.displayName().trim());
        u.setRole(req.trainer() ? Role.TRAINER : Role.USER);
        u.setLocale(I18n.lang());
        u.setPrivacyAcceptedAt(Instant.now());
        u.setPrivacyVersion(props.privacyVersion());
        users.save(u);
        sendVerification(u);
        metrics.counter("tp_registrations_total").increment();
        return issue(u);
    }

    /** Authentication exceptions do not roll back the transaction – the failed-attempt counter must be saved. */
    @Transactional(noRollbackFor = {BadCredentialsException.class, ApiException.class, DisabledException.class})
    public AuthResponse login(LoginRequest req) {
        User u = users.findByEmailIgnoreCase(req.email().trim()).orElse(null);
        if (u == null) {
            encoder.matches(req.password(), dummy());
            metrics.counter("tp_logins_total", "result", "unknown_user").increment();
            throw new BadCredentialsException("bad");
        }
        Instant now = Instant.now();
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(now)) {
            long minutes = Math.max(1, Duration.between(now, u.getLockedUntil()).toMinutes() + 1);
            metrics.counter("tp_logins_total", "result", "locked").increment();
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    I18n.t("The account is temporarily locked after too many failed sign-in attempts. Try again in %s min.", minutes));
        }
        if (!encoder.matches(req.password(), u.getPasswordHash())) {
            int failed = u.getFailedLogins() + 1;
            if (failed >= props.auth().maxFailedLogins()) {
                u.setLockedUntil(now.plus(props.auth().lockMinutes(), ChronoUnit.MINUTES));
                u.setFailedLogins(0);
                audit.record(null, u.getId(), "ACCOUNT_LOCKED", "Too many failed sign-in attempts");
            } else {
                u.setFailedLogins(failed);
            }
            metrics.counter("tp_logins_total", "result", "bad_password").increment();
            throw new BadCredentialsException("bad");
        }
        u.setFailedLogins(0);
        u.setLockedUntil(null);
        if (!u.isEnabled()) throw new DisabledException("disabled");
        if (props.auth().requireVerifiedEmail() && !u.isEmailVerified()) {
            throw ApiException.forbidden(I18n.t("Confirm your e-mail address – we sent you an activation link."));
        }
        metrics.counter("tp_logins_total", "result", "ok").increment();
        return issue(u);
    }

    @Transactional
    public AuthResponse refresh(String rawToken) {
        RefreshToken stored = refreshTokens.findByTokenHash(hash(rawToken))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, I18n.t("Session expired")));
        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now()) || !stored.getUser().isEnabled()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, I18n.t("Session expired"));
        }
        stored.setRevoked(true); // refresh token rotation
        return issue(stored.getUser());
    }

    @Transactional
    public void logout(String rawToken) {
        refreshTokens.findByTokenHash(hash(rawToken)).ifPresent(t -> t.setRevoked(true));
    }

    @Transactional(readOnly = true)
    public UserDto me(AuthUser me) {
        return toDto(users.findById(me.id()).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, I18n.t("User does not exist"))));
    }

    // ───────────── e-mail verification ─────────────

    @Transactional
    public void verifyEmail(String rawToken) {
        User u = consume(rawToken, TokenType.VERIFY_EMAIL);
        u.setEmailVerified(true);
    }

    @Transactional
    public void resendVerification(AuthUser me) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("User"));
        if (!u.isEmailVerified()) sendVerification(u);
    }

    private void sendVerification(User u) {
        String link = props.publicUrl() + "/verify-email?token=" + createToken(u, TokenType.VERIFY_EMAIL, VERIFY_TTL);
        String l = u.getLocale();
        mail.send(u.getEmail(), I18n.tl(l, "Confirm your e-mail address – Training Plan"),
                MailService.layout(l, I18n.tl(l, "Welcome, %s", u.getDisplayName()),
                        I18n.tl(l, "Thanks for signing up. Confirm your e-mail address to get the most out of your account (the link is valid for 2 days)."),
                        I18n.tl(l, "Confirm e-mail"), link, I18n.tl(l, "If you did not create this account, you can ignore this message.")));
    }

    // ───────────── password reset and change ─────────────

    /** Always ends in "success" – the response does not reveal whether the account exists. */
    @Transactional
    public void forgotPassword(String email) {
        users.findByEmailIgnoreCase(email.trim()).filter(User::isEnabled).ifPresent(u -> {
            String link = props.publicUrl() + "/reset-password?token=" + createToken(u, TokenType.RESET_PASSWORD, RESET_TTL);
            String l = u.getLocale();
            mail.send(u.getEmail(), I18n.tl(l, "Password reset – Training Plan"),
                    MailService.layout(l, I18n.tl(l, "Password reset"),
                            I18n.tl(l, "We received a request to set a new password. The link is valid for 1 hour and can be used only once."),
                            I18n.tl(l, "Set a new password"), link, I18n.tl(l, "If you did not request a reset, ignore this message – your password will stay unchanged.")));
        });
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        User u = consume(rawToken, TokenType.RESET_PASSWORD);
        u.setPasswordHash(encoder.encode(newPassword));
        u.setFailedLogins(0);
        u.setLockedUntil(null);
        u.setEmailVerified(true); // access to the mailbox has just been proven
        refreshTokens.revokeAllForUser(u.getId()); // all sessions expire
        audit.record(u.getId(), u.getId(), "PASSWORD_RESET", null);
        notifyPasswordChanged(u);
    }

    @Transactional
    public AuthResponse changePassword(AuthUser me, String current, String next) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("User"));
        if (!encoder.matches(current, u.getPasswordHash())) throw ApiException.badRequest(I18n.t("The current password is incorrect"));
        u.setPasswordHash(encoder.encode(next));
        refreshTokens.revokeAllForUser(u.getId());
        audit.record(u.getId(), u.getId(), "PASSWORD_CHANGED", null);
        notifyPasswordChanged(u);
        return issue(u);
    }

    private void notifyPasswordChanged(User u) {
        String l = u.getLocale();
        mail.send(u.getEmail(), I18n.tl(l, "Your password was changed – Training Plan"),
                MailService.layout(l, I18n.tl(l, "Your password was changed"),
                        I18n.tl(l, "The password of your account has just been changed and all sessions were signed out."),
                        null, null, I18n.tl(l, "If this was not you, use “Forgot password” right away and contact the administrator.")));
    }

    // ───────────── one-time tokens ─────────────

    private String createToken(User u, TokenType type, Duration ttl) {
        oneTime.deleteUnused(u.getId(), type); // a new link invalidates the previous ones
        String raw = randomToken();
        OneTimeToken t = new OneTimeToken();
        t.setUser(u);
        t.setType(type);
        t.setTokenHash(hash(raw));
        t.setExpiresAt(Instant.now().plus(ttl));
        oneTime.save(t);
        return raw;
    }

    private User consume(String raw, TokenType type) {
        OneTimeToken t = oneTime.findByTokenHash(hash(raw)).orElseThrow(AuthService::invalidLink);
        if (t.getType() != type || t.getUsedAt() != null || t.getExpiresAt().isBefore(Instant.now())) throw invalidLink();
        t.setUsedAt(Instant.now());
        return t.getUser();
    }

    private static ApiException invalidLink() {
        return ApiException.badRequest(I18n.t("The link is invalid or has expired. Request a new one."));
    }

    // ───────────── helpers ─────────────

    public static UserDto toDto(User u) {
        return new UserDto(u.getId(), u.getEmail(), u.getDisplayName(), u.getRole(), u.isEnabled(), u.isEmailVerified());
    }

    private AuthResponse issue(User u) {
        String raw = randomToken();
        RefreshToken rt = new RefreshToken();
        rt.setUser(u);
        rt.setTokenHash(hash(raw));
        rt.setExpiresAt(Instant.now().plus(props.jwt().refreshTtlDays(), ChronoUnit.DAYS));
        refreshTokens.save(rt);
        return new AuthResponse(jwt.generateAccessToken(u), raw, toDto(u));
    }

    private String dummy() {
        String h = dummyHash;
        if (h == null) dummyHash = h = encoder.encode("dummy-password-for-timing");
        return h;
    }

    private static String randomToken() {
        byte[] bytes = new byte[48];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String hash(String raw) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static String esc(String s) {
        return HtmlUtils.htmlEscape(s);
    }
}
