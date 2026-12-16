package com.trainingplan.config;

import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * W profilu "prod" aplikacja odmawia startu z domyślnymi (publicznie znanymi) sekretami – dzięki temu nie da się
 * przez pomyłkę wystawić do internetu instancji z hasłem admina z README.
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
        if (secret == null || secret.length() < 32 || secret.startsWith("dev-only")) problems.add("JWT_SECRET musi być losowym sekretem (min. 32 znaki)");
        String pass = props.bootstrap().adminPassword();
        if (pass == null || pass.length() < 12 || pass.equals("Admin123!")) problems.add("ADMIN_PASSWORD musi być silnym hasłem (min. 12 znaków), inne niż domyślne");
        if (props.bootstrap().seedDemo()) problems.add("SEED_DEMO musi mieć wartość false (konta demo mają publiczne hasła)");
        if (props.corsOrigins().stream().anyMatch(o -> o.contains("localhost"))) log.warn("CORS_ORIGINS zawiera localhost – upewnij się, że to zamierzone");
        if (!props.mail().enabled()) log.warn("MAIL_ENABLED=false – e-maile (reset hasła, weryfikacja) nie będą wysyłane");
        if (!props.auth().requireVerifiedEmail()) log.warn("REQUIRE_VERIFIED_EMAIL=false – logowanie nie wymaga potwierdzonego e-maila");
        if (!problems.isEmpty()) {
            throw new IllegalStateException("Niebezpieczna konfiguracja produkcyjna:\n - " + String.join("\n - ", problems));
        }
    }
}
