package com.trainingplan.service;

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

    /** Skrót bcrypt „nieistniejącego” konta – wyrównuje czas odpowiedzi, by nie zdradzać, czy e-mail jest w bazie. */
    private volatile String dummyHash;

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (users.existsByEmailIgnoreCase(req.email())) {
            throw ApiException.conflict("Konto z tym adresem e-mail już istnieje");
        }
        User u = new User();
        u.setEmail(req.email().trim().toLowerCase());
        u.setPasswordHash(encoder.encode(req.password()));
        u.setDisplayName(req.displayName().trim());
        u.setRole(req.trainer() ? Role.TRAINER : Role.USER);
        u.setPrivacyAcceptedAt(Instant.now());
        u.setPrivacyVersion(props.privacyVersion());
        users.save(u);
        sendVerification(u);
        metrics.counter("tp_registrations_total").increment();
        return issue(u);
    }

    /** Wyjątki uwierzytelnienia nie cofają transakcji – licznik nieudanych prób musi zostać zapisany. */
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
                    "Konto jest tymczasowo zablokowane po wielu nieudanych próbach logowania. Spróbuj za " + minutes + " min.");
        }
        if (!encoder.matches(req.password(), u.getPasswordHash())) {
            int failed = u.getFailedLogins() + 1;
            if (failed >= props.auth().maxFailedLogins()) {
                u.setLockedUntil(now.plus(props.auth().lockMinutes(), ChronoUnit.MINUTES));
                u.setFailedLogins(0);
                audit.record(null, u.getId(), "ACCOUNT_LOCKED", "Zbyt wiele nieudanych prób logowania");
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
            throw ApiException.forbidden("Potwierdź adres e-mail – wysłaliśmy do Ciebie link aktywacyjny.");
        }
        metrics.counter("tp_logins_total", "result", "ok").increment();
        return issue(u);
    }

    @Transactional
    public AuthResponse refresh(String rawToken) {
        RefreshToken stored = refreshTokens.findByTokenHash(hash(rawToken))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Sesja wygasła"));
        if (stored.isRevoked() || stored.getExpiresAt().isBefore(Instant.now()) || !stored.getUser().isEnabled()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Sesja wygasła");
        }
        stored.setRevoked(true); // rotacja tokenów odświeżających
        return issue(stored.getUser());
    }

    @Transactional
    public void logout(String rawToken) {
        refreshTokens.findByTokenHash(hash(rawToken)).ifPresent(t -> t.setRevoked(true));
    }

    @Transactional(readOnly = true)
    public UserDto me(AuthUser me) {
        return toDto(users.findById(me.id()).orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Użytkownik nie istnieje")));
    }

    // ───────────── potwierdzenie e-mail ─────────────

    @Transactional
    public void verifyEmail(String rawToken) {
        User u = consume(rawToken, TokenType.VERIFY_EMAIL);
        u.setEmailVerified(true);
    }

    @Transactional
    public void resendVerification(AuthUser me) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("Użytkownik"));
        if (!u.isEmailVerified()) sendVerification(u);
    }

    private void sendVerification(User u) {
        String link = props.publicUrl() + "/verify-email?token=" + createToken(u, TokenType.VERIFY_EMAIL, VERIFY_TTL);
        mail.send(u.getEmail(), "Potwierdź adres e-mail – Training Plan",
                MailService.layout("Witaj, " + u.getDisplayName(),
                        "Dziękujemy za rejestrację. Potwierdź adres e-mail, aby w pełni korzystać z konta (link ważny 2 dni).",
                        "Potwierdź e-mail", link, "Jeśli to nie Ty zakładałeś(-aś) konto, zignoruj tę wiadomość."));
    }

    // ───────────── reset i zmiana hasła ─────────────

    /** Zawsze kończy się „sukcesem” – odpowiedź nie zdradza, czy konto istnieje. */
    @Transactional
    public void forgotPassword(String email) {
        users.findByEmailIgnoreCase(email.trim()).filter(User::isEnabled).ifPresent(u -> {
            String link = props.publicUrl() + "/reset-password?token=" + createToken(u, TokenType.RESET_PASSWORD, RESET_TTL);
            mail.send(u.getEmail(), "Reset hasła – Training Plan",
                    MailService.layout("Reset hasła",
                            "Otrzymaliśmy prośbę o ustawienie nowego hasła. Link jest ważny 1 godzinę i działa tylko raz.",
                            "Ustaw nowe hasło", link, "Jeśli to nie Ty prosiłeś(-aś) o reset, zignoruj tę wiadomość – hasło pozostanie bez zmian."));
        });
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        User u = consume(rawToken, TokenType.RESET_PASSWORD);
        u.setPasswordHash(encoder.encode(newPassword));
        u.setFailedLogins(0);
        u.setLockedUntil(null);
        u.setEmailVerified(true); // dostęp do skrzynki został właśnie udowodniony
        refreshTokens.revokeAllForUser(u.getId()); // wszystkie sesje wygasają
        audit.record(u.getId(), u.getId(), "PASSWORD_RESET", null);
        notifyPasswordChanged(u);
    }

    @Transactional
    public AuthResponse changePassword(AuthUser me, String current, String next) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("Użytkownik"));
        if (!encoder.matches(current, u.getPasswordHash())) throw ApiException.badRequest("Obecne hasło jest nieprawidłowe");
        u.setPasswordHash(encoder.encode(next));
        refreshTokens.revokeAllForUser(u.getId());
        audit.record(u.getId(), u.getId(), "PASSWORD_CHANGED", null);
        notifyPasswordChanged(u);
        return issue(u);
    }

    private void notifyPasswordChanged(User u) {
        mail.send(u.getEmail(), "Hasło zostało zmienione – Training Plan",
                MailService.layout("Hasło zostało zmienione",
                        "Hasło do Twojego konta właśnie zmieniono, a wszystkie sesje zostały wylogowane.",
                        null, null, "Jeśli to nie Ty, natychmiast użyj opcji „Nie pamiętam hasła” i skontaktuj się z administratorem."));
    }

    // ───────────── tokeny jednorazowe ─────────────

    private String createToken(User u, TokenType type, Duration ttl) {
        oneTime.deleteUnused(u.getId(), type); // nowy link unieważnia poprzednie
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
        return ApiException.badRequest("Link jest nieprawidłowy lub wygasł. Poproś o nowy.");
    }

    // ───────────── pomocnicze ─────────────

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
