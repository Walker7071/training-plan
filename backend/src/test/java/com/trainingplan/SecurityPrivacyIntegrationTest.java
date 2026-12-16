package com.trainingplan;

import com.fasterxml.jackson.databind.JsonNode;
import com.trainingplan.infra.MailService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.util.LinkedMultiValueMap;

import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/** E-mail, password reset, account lock, GDPR (export, deletion, access log) and security headers. */
class SecurityPrivacyIntegrationTest extends IntegrationTest {
    @Autowired
    MailService mail;

    private static final Pattern TOKEN = Pattern.compile("token=([A-Za-z0-9_-]+)");

    private String tokenFromMail(String email, String subjectPart) {
        MailService.Mail m = mail.lastTo(email);
        assertThat(m).as("e-mail sent to " + email).isNotNull();
        assertThat(m.subject()).contains(subjectPart);
        Matcher matcher = TOKEN.matcher(m.html());
        assertThat(matcher.find()).isTrue();
        return matcher.group(1);
    }

    @Test
    void registrationRequiresTermsAndSendsVerificationEmail() {
        String email = "v" + UUID.randomUUID().toString().substring(0, 8) + "@test.pl";
        var noTerms = call(HttpMethod.POST, "/api/auth/register", null,
                Map.of("email", email, "password", "Passw0rd!", "displayName", "V", "acceptTerms", false));
        assertThat(noTerms.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        var reg = call(HttpMethod.POST, "/api/auth/register", null,
                Map.of("email", email, "password", "Passw0rd!", "displayName", "V", "acceptTerms", true));
        assertThat(reg.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(reg.getBody().get("user").get("emailVerified").asBoolean()).isFalse();
        String access = reg.getBody().get("accessToken").asText();

        String token = tokenFromMail(email, "Confirm");
        assertThat(call(HttpMethod.POST, "/api/auth/verify-email", null, Map.of("token", token)).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(call(HttpMethod.GET, "/api/auth/me", access, null).getBody().get("emailVerified").asBoolean()).isTrue();
        // the token is single-use
        assertThat(call(HttpMethod.POST, "/api/auth/verify-email", null, Map.of("token", token)).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(call(HttpMethod.POST, "/api/auth/verify-email", null, Map.of("token", "zmyslony")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void passwordResetFlowRevokesSessionsAndIsOneTime() {
        Session s = register(false);
        var reg = call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", s.email(), "password", "Passw0rd!"));
        String oldRefresh = reg.getBody().get("refreshToken").asText();

        // non-existent account – the same response (no user enumeration)
        assertThat(call(HttpMethod.POST, "/api/auth/forgot-password", null, Map.of("email", "nobody@nowhere.test")).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(mail.lastTo("nobody@nowhere.test")).isNull();

        assertThat(call(HttpMethod.POST, "/api/auth/forgot-password", null, Map.of("email", s.email())).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        String token = tokenFromMail(s.email(), "Password reset");

        assertThat(call(HttpMethod.POST, "/api/auth/reset-password", null, Map.of("token", token, "password", "krotkie")).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(call(HttpMethod.POST, "/api/auth/reset-password", null, Map.of("token", token, "password", "NoweHaslo123")).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);

        assertThat(call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", s.email(), "password", "Passw0rd!")).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", s.email(), "password", "NoweHaslo123")).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        // the old session was signed out and the link does not work a second time
        assertThat(call(HttpMethod.POST, "/api/auth/refresh", null, Map.of("refreshToken", oldRefresh)).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(call(HttpMethod.POST, "/api/auth/reset-password", null, Map.of("token", token, "password", "InneHaslo1234")).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void changePasswordRequiresCurrentPassword() {
        Session s = register(false);
        assertThat(call(HttpMethod.POST, "/api/auth/change-password", s.token(),
                Map.of("currentPassword", "zle", "newPassword", "NoweHaslo123")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        var ok = call(HttpMethod.POST, "/api/auth/change-password", s.token(),
                Map.of("currentPassword", "Passw0rd!", "newPassword", "NoweHaslo123"));
        assertThat(ok.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", s.email(), "password", "NoweHaslo123")).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }

    @Test
    void accountLocksAfterRepeatedFailures() {
        Session s = register(false);
        for (int i = 0; i < 5; i++) {
            assertThat(call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", s.email(), "password", "wrong" + i)).getStatusCode())
                    .isEqualTo(HttpStatus.UNAUTHORIZED);
        }
        // even the correct password is rejected while the lock lasts
        var locked = call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", s.email(), "password", "Passw0rd!"));
        assertThat(locked.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(locked.getBody().get("message").asText()).contains("locked");
    }

    @Test
    void exportAndDeleteAccount() {
        Session s = register(false);
        call(HttpMethod.POST, "/api/plans", s.token(), Map.of("name", "Plan do eksportu"));
        call(HttpMethod.POST, "/api/measurements", s.token(), Map.of("measuredOn", "2026-01-10", "weightKg", 80));

        var export = call(HttpMethod.GET, "/api/account/export", s.token(), null);
        assertThat(export.getStatusCode()).isEqualTo(HttpStatus.OK);
        JsonNode body = export.getBody();
        assertThat(body.get("profile").get("email").asText()).isEqualTo(s.email());
        assertThat(body.get("profile").has("passwordHash")).isFalse();
        assertThat(body.get("plans")).hasSize(1);
        assertThat(body.get("measurements")).hasSize(1);
        assertThat(body.get("profile").get("privacyVersion").asText()).isNotBlank();

        assertThat(call(HttpMethod.POST, "/api/account/delete", s.token(), Map.of("password", "zle")).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(call(HttpMethod.POST, "/api/account/delete", s.token(), Map.of("password", "Passw0rd!")).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", s.email(), "password", "Passw0rd!")).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        // the token is still a valid JWT, but the account does not exist
        assertThat(call(HttpMethod.GET, "/api/auth/me", s.token(), null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void trainerAccessToClientDataIsLoggedAndVisibleToClient() {
        Session trainer = register(true), client = register(false);
        long relId = call(HttpMethod.POST, "/api/trainer/clients/invite", trainer.token(), Map.of("email", client.email()))
                .getBody().get("id").asLong();
        // the invitation sent an e-mail to the client
        assertThat(mail.lastTo(client.email()).subject()).contains("invitation");
        call(HttpMethod.POST, "/api/relations/" + relId + "/respond", client.token(), Map.of("accept", true));

        assertThat(call(HttpMethod.GET, "/api/stats/overview?userId=" + client.id(), trainer.token(), null).getStatusCode()).isEqualTo(HttpStatus.OK);
        // own access is not logged, the trainer's access is
        call(HttpMethod.GET, "/api/stats/overview", client.token(), null);

        var log = call(HttpMethod.GET, "/api/account/access-log", client.token(), null);
        assertThat(log.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(log.getBody().get("content")).isNotEmpty();
        assertThat(log.getBody().get("content").get(0).get("action").asText()).isEqualTo("DATA_ACCESS");
        assertThat(log.getBody().get("content").get(0).get("actor").asText()).isEqualTo("Test User");
        assertThat(log.getBody().get("content").get(0).get("detail").asText()).contains("/api/stats/overview");
    }

    @Test
    void securityHeadersAndPublicConfig() {
        var res = rest.getForEntity("/api/config", JsonNode.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody().get("privacyVersion").asText()).isNotBlank();
        assertThat(res.getBody().get("billingEnabled").asBoolean()).isFalse();
        assertThat(res.getHeaders().getFirst("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(res.getHeaders().getFirst("X-Frame-Options")).isEqualTo("DENY");
        assertThat(res.getHeaders().getFirst("X-Request-Id")).isNotBlank();
    }

    @Test
    void prometheusMetricsAvailableLocally() {
        call(HttpMethod.GET, "/api/muscles", register(false).token(), null);
        var res = rest.getForEntity("/actuator/prometheus", String.class);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody()).contains("http_server_requests_seconds").contains("tp_registrations_total");
    }

    @Test
    void billingDisabledMeansNoLimits() {
        Session trainer = register(true);
        var res = call(HttpMethod.GET, "/api/billing", trainer.token(), null);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(res.getBody().get("enabled").asBoolean()).isFalse();
        assertThat(res.getBody().has("clientLimit")).isFalse();
        // a regular user has no access to trainer billing
        assertThat(call(HttpMethod.GET, "/api/billing", register(false).token(), null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        // a webhook without payments and without a signature is rejected
        assertThat(call(HttpMethod.POST, "/api/billing/webhook", null, Map.of("type", "x")).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void exerciseImageUploadValidatesContentAndIsServed() {
        Session admin = admin();
        var created = call(HttpMethod.POST, "/api/exercises", admin.token(), Map.of("name", "Exercise with a photo " + UUID.randomUUID(),
                "equipment", "BARBELL", "difficulty", "BEGINNER", "category", "STRENGTH",
                "muscles", java.util.List.of(Map.of("muscleCode", "biceps", "role", "PRIMARY"))));
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long id = created.getBody().get("id").asLong();

        // a "PNG" without a valid signature is rejected
        assertThat(upload(id, admin.token(), "this is not an image".getBytes(), "image/png").getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(upload(id, admin.token(), new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0}, "text/plain").getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        // a file over the limit (3 MB) – a clear 413 error, not 500
        assertThat(upload(id, admin.token(), new byte[4 * 1024 * 1024], "image/png").getStatusCode()).isEqualTo(HttpStatus.PAYLOAD_TOO_LARGE);

        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 'I', 'H', 'D', 'R'};
        var ok = upload(id, admin.token(), png, "image/png");
        assertThat(ok.getStatusCode()).isEqualTo(HttpStatus.OK);
        String url = ok.getBody().get("imageUrl").asText();
        assertThat(url).startsWith("/api/public/files/exercises/" + id + "/").endsWith(".png");
        var file = download(url, null);
        assertThat(file.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(file.getBody()).isEqualTo(png);
        // files outside the photo directory cannot be read
        assertThat(download("/api/public/files/..%2f..%2fapplication.yml", null).getStatusCode().is2xxSuccessful()).isFalse();

        // a regular user cannot change the photo of an approved exercise
        assertThat(upload(id, register(false).token(), png, "image/png").getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.DELETE, "/api/exercises/" + id + "/image", admin.token(), null).getBody().has("imageUrl")).isFalse();
    }

    private ResponseEntity<JsonNode> upload(long exerciseId, String token, byte[] data, String contentType) {
        HttpHeaders partHeaders = new HttpHeaders();
        partHeaders.setContentType(MediaType.parseMediaType(contentType));
        var parts = new LinkedMultiValueMap<String, Object>();
        parts.add("file", new HttpEntity<>(new ByteArrayResource(data) {
            @Override
            public String getFilename() {
                return "x.bin";
            }
        }, partHeaders));
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.MULTIPART_FORM_DATA);
        h.setBearerAuth(token);
        return rest.exchange("/api/exercises/" + exerciseId + "/image", HttpMethod.PUT, new HttpEntity<>(parts, h), JsonNode.class);
    }
}
