package com.trainingplan;

import com.fasterxml.jackson.databind.JsonNode;
import com.trainingplan.infra.MailService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** English is the default language; Polish is served when the client asks for it (Accept-Language / stored user locale). */
class LocalizationIntegrationTest extends IntegrationTest {
    @Autowired
    MailService mail;

    private ResponseEntity<JsonNode> call(HttpMethod method, String path, String token, String lang, Object body) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        if (token != null) h.setBearerAuth(token);
        if (lang != null) h.set(HttpHeaders.ACCEPT_LANGUAGE, lang);
        return rest.exchange(path, method, new HttpEntity<>(body, h), JsonNode.class);
    }

    @Test
    void errorsAreEnglishByDefaultAndPolishOnRequest() {
        var body = Map.of("email", "nobody@nowhere.test", "password", "WrongPass1");
        assertThat(call(HttpMethod.POST, "/api/auth/login", null, null, body).getBody().get("message").asText())
                .isEqualTo("Invalid e-mail or password");
        assertThat(call(HttpMethod.POST, "/api/auth/login", null, "de-DE", body).getBody().get("message").asText())
                .isEqualTo("Invalid e-mail or password"); // unsupported language falls back to English
        assertThat(call(HttpMethod.POST, "/api/auth/login", null, "pl", body).getBody().get("message").asText())
                .isEqualTo("Nieprawidłowy e-mail lub hasło");
        assertThat(call(HttpMethod.GET, "/api/plans", null, "pl-PL,pl;q=0.9", null).getBody().get("message").asText())
                .isEqualTo("Wymagane logowanie");
        assertThat(call(HttpMethod.GET, "/api/plans", null, null, null).getBody().get("message").asText())
                .isEqualTo("Authentication required");
    }

    @Test
    void validationMessagesAreTranslated() {
        var weak = Map.of("email", "a" + UUID.randomUUID().toString().substring(0, 6) + "@test.pl", "password", "short", "displayName", "X", "acceptTerms", true);
        var en = call(HttpMethod.POST, "/api/auth/register", null, null, weak);
        assertThat(en.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(en.getBody().get("errors").get("password").asText()).isEqualTo("Password must be 8–72 characters");
        var pl = call(HttpMethod.POST, "/api/auth/register", null, "pl", weak);
        assertThat(pl.getBody().get("errors").get("password").asText()).isEqualTo("Hasło musi mieć 8–72 znaków");
    }

    @Test
    void exercisesAreEnglishWithPolishNamesAndSearchMatchesBoth() {
        Session s = register(false);
        var en = call(HttpMethod.GET, "/api/exercises?q=deadlift&size=50", s.token(), null, null).getBody().get("content");
        assertThat(en).anyMatch(e -> e.get("name").asText().equals("Deadlift"));

        var pl = call(HttpMethod.GET, "/api/exercises?q=martwy&size=50", s.token(), "pl", null).getBody().get("content");
        assertThat(pl).isNotEmpty();
        JsonNode deadlift = null;
        for (JsonNode e : pl) if (e.get("nameEn").asText().equals("Deadlift")) deadlift = e;
        assertThat(deadlift).isNotNull();
        assertThat(deadlift.get("name").asText()).isEqualTo("Martwy ciąg");
        assertThat(deadlift.get("muscles").get(0).get("muscleName").asText()).isNotBlank();

        // the same exercise in English is not served from the Polish cache entry
        var again = call(HttpMethod.GET, "/api/exercises?q=deadlift&size=50", s.token(), null, null).getBody().get("content");
        assertThat(again.get(0).get("name").asText()).doesNotContain("ciąg");
    }

    @Test
    void emailsFollowTheRecipientsLanguage() {
        String email = "l" + UUID.randomUUID().toString().substring(0, 8) + "@test.pl";
        var reg = call(HttpMethod.POST, "/api/auth/register", null, "pl", Map.of("email", email, "password", "Passw0rd!", "displayName", "Ola", "acceptTerms", true));
        assertThat(reg.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        MailService.Mail welcome = mail.lastTo(email);
        assertThat(welcome.subject()).isEqualTo("Potwierdź adres e-mail – Training Plan");
        assertThat(welcome.html()).contains("Witaj, Ola");

        // switching the stored language changes later e-mails regardless of the request header
        String token = reg.getBody().get("accessToken").asText();
        assertThat(call(HttpMethod.PUT, "/api/account/locale", token, null, Map.of("locale", "en")).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        call(HttpMethod.POST, "/api/auth/forgot-password", null, "pl", Map.of("email", email));
        assertThat(mail.lastTo(email).subject()).isEqualTo("Password reset – Training Plan");

        assertThat(call(HttpMethod.PUT, "/api/account/locale", token, null, Map.of("locale", "de")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void exportsAndTemplatesFollowTheRequestLanguage() {
        Session s = register(false);
        var tpl = call(HttpMethod.GET, "/api/templates", s.token(), null, null).getBody();
        assertThat(tpl.get(0).get("description").asText()).isEqualTo("Classic 3-day split: push, pull, legs.");
        var tplPl = call(HttpMethod.GET, "/api/templates", s.token(), "pl", null).getBody();
        assertThat(tplPl.get(0).get("description").asText()).isEqualTo("Klasyczny podział 3-dniowy: pchanie, ciągnięcie, nogi.");

        long planId = call(HttpMethod.POST, "/api/plans/from-template/ppl", s.token(), "pl", null).getBody().get("id").asLong();
        HttpHeaders h = new HttpHeaders();
        h.setBearerAuth(s.token());
        h.set(HttpHeaders.ACCEPT_LANGUAGE, "pl");
        var txt = rest.exchange("/api/plans/" + planId + "/export?format=txt", HttpMethod.GET, new HttpEntity<>(h), byte[].class);
        String text = new String(txt.getBody(), StandardCharsets.UTF_8);
        assertThat(text).contains("PLAN TRENINGOWY", "DZIEŃ 1", "Wyciskanie sztangi leżąc");

        h.set(HttpHeaders.ACCEPT_LANGUAGE, "en");
        var en = rest.exchange("/api/plans/" + planId + "/export?format=txt", HttpMethod.GET, new HttpEntity<>(h), byte[].class);
        assertThat(new String(en.getBody(), StandardCharsets.UTF_8)).contains("TRAINING PLAN", "DAY 1", "Barbell bench press");
    }
}
