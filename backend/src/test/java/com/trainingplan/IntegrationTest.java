package com.trainingplan;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

import java.util.Map;
import java.util.UUID;

/**
 * Bazowa klasa testów integracyjnych: prawdziwy PostgreSQL + prawdziwe JWT.
 * Domyślnie baza startuje w Testcontainers (CI, lokalny Docker). Gdy ustawiono TEST_DB_URL,
 * używana jest wskazana, zewnętrzna baza (przydatne, gdy Testcontainers nie widzi Dockera).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(properties = {
        "app.rate-limit.enabled=false", // limity mają osobny test; tu setki żądań z jednego IP
        "app.storage.local-dir=target/test-uploads",
        "management.prometheus.metrics.export.enabled=true" // w testach Spring domyślnie wyłącza eksport metryk
})
public abstract class IntegrationTest {
    private static PostgreSQLContainer<?> postgres;

    @DynamicPropertySource
    static synchronized void database(DynamicPropertyRegistry registry) {
        String url = System.getenv("TEST_DB_URL");
        if (url != null) {
            registry.add("spring.datasource.url", () -> url);
            registry.add("spring.datasource.username", () -> System.getenv().getOrDefault("TEST_DB_USER", "trainingplan"));
            registry.add("spring.datasource.password", () -> System.getenv().getOrDefault("TEST_DB_PASSWORD", "trainingplan"));
            return;
        }
        if (postgres == null) {
            postgres = new PostgreSQLContainer<>("postgres:16-alpine");
            postgres.start();
        }
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired
    protected TestRestTemplate rest;
    @Autowired
    protected ObjectMapper mapper;

    protected record Session(String token, long id, String email) {}

    protected ResponseEntity<JsonNode> call(HttpMethod method, String path, String token, Object body) {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        if (token != null) h.setBearerAuth(token);
        return rest.exchange(path, method, new HttpEntity<>(body, h), JsonNode.class);
    }

    protected ResponseEntity<byte[]> download(String path, String token) {
        HttpHeaders h = new HttpHeaders();
        if (token != null) h.setBearerAuth(token);
        return rest.exchange(path, HttpMethod.GET, new HttpEntity<>(h), byte[].class);
    }

    protected Session register(boolean trainer) {
        String email = "u" + UUID.randomUUID().toString().substring(0, 8) + "@test.pl";
        var res = call(HttpMethod.POST, "/api/auth/register", null,
                Map.of("email", email, "password", "Passw0rd!", "displayName", "Test User", "trainer", trainer, "acceptTerms", true));
        return new Session(res.getBody().get("accessToken").asText(), res.getBody().get("user").get("id").asLong(), email);
    }

    protected Session login(String email, String password) {
        var res = call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", email, "password", password));
        return new Session(res.getBody().get("accessToken").asText(), res.getBody().get("user").get("id").asLong(), email);
    }

    protected Session admin() {
        return login("admin@trainingplan.local", "Admin123!");
    }
}
