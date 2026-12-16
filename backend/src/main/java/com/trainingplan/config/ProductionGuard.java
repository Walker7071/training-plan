package com.trainingplan.config;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * In the "prod" profile the application refuses to start with default (publicly known) secrets – so an instance with
 * the admin password from the README cannot be exposed to the internet by mistake.
 */
@Component
@Profile("prod")
@RequiredArgsConstructor
@Slf4j
public class ProductionGuard {
    private final AppProperties props;

    @PostConstruct
    void verify() {
        List<String> problems = new ArrayList<>();
        String secret = props.jwt().secret();
        if (secret == null || secret.length() < 32 || secret.startsWith("dev-only")) problems.add("JWT_SECRET must be a random secret (min. 32 characters)");
        String pass = props.bootstrap().adminPassword();
        if (pass == null || pass.length() < 12 || pass.equals("Admin123!")) problems.add("ADMIN_PASSWORD must be a strong password (min. 12 characters), not the default");
        if (props.bootstrap().seedDemo()) problems.add("SEED_DEMO must be false (demo accounts have public passwords)");
        if (props.corsOrigins().stream().anyMatch(o -> o.contains("localhost"))) log.warn("CORS_ORIGINS contains localhost – make sure this is intended");
        if (!props.mail().enabled()) log.warn("MAIL_ENABLED=false – e-mails (password reset, verification) will not be sent");
        if (!props.auth().requireVerifiedEmail()) log.warn("REQUIRE_VERIFIED_EMAIL=false – sign-in does not require a verified e-mail");
        if (!problems.isEmpty()) {
            throw new IllegalStateException("Unsafe production configuration:\n - " + String.join("\n - ", problems));
        }
    }
}
