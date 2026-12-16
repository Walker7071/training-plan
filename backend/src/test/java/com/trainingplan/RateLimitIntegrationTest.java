package com.trainingplan;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.TestPropertySource;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Uses java.net.http instead of TestRestTemplate: the Apache HttpClient 5 client retries 429 responses on its own
 * according to the Retry-After header, which would hide the limit from the assertions.
 */
@TestPropertySource(properties = {"app.rate-limit.enabled=true", "app.rate-limit.login-per-minute=4", "app.rate-limit.password-reset-per-minute=3"})
class RateLimitIntegrationTest extends IntegrationTest {
    @LocalServerPort
    int port;

    private final HttpClient http = HttpClient.newHttpClient();

    private HttpResponse<String> post(String path, String json) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(json)).build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void loginIsThrottledPerIp() throws Exception {
        int unauthorized = 0, tooMany = 0;
        HttpResponse<String> limited = null;
        for (int i = 0; i < 8; i++) {
            var res = post("/api/auth/login", "{\"email\":\"nobody" + i + "@test.pl\",\"password\":\"x\"}");
            if (res.statusCode() == 401) unauthorized++;
            if (res.statusCode() == 429) {
                tooMany++;
                limited = res;
            }
        }
        assertThat(unauthorized).isEqualTo(4);   // bucket capacity = 4 requests per minute
        assertThat(tooMany).isEqualTo(4);
        assertThat(limited.headers().firstValue("Retry-After")).isPresent();
        JsonNode body = mapper.readTree(limited.body());
        assertThat(body.get("status").asInt()).isEqualTo(429);
        // the limit applies only to the given endpoint – the rest of the API keeps working
        var cfg = http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/config")).build(), HttpResponse.BodyHandlers.ofString());
        assertThat(cfg.statusCode()).isEqualTo(200);
    }

    @Test
    void passwordResetRequestsAreThrottled() throws Exception {
        int ok = 0, tooMany = 0;
        for (int i = 0; i < 6; i++) {
            var res = post("/api/auth/forgot-password", "{\"email\":\"spam" + i + "@test.pl\"}");
            if (res.statusCode() == 204) ok++;
            if (res.statusCode() == 429) tooMany++;
        }
        assertThat(ok).isEqualTo(3);
        assertThat(tooMany).isEqualTo(3);
    }
}
