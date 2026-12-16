package com.trainingplan;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AuthAndExerciseIntegrationTest extends IntegrationTest {

    @Test
    void registerLoginAndMe() {
        Session s = register(false);
        var me = call(HttpMethod.GET, "/api/auth/me", s.token(), null);
        assertThat(me.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(me.getBody().get("email").asText()).isEqualTo(s.email());
        assertThat(me.getBody().get("role").asText()).isEqualTo("USER");

        var dup = call(HttpMethod.POST, "/api/auth/register", null,
                Map.of("email", s.email(), "password", "Passw0rd!", "displayName", "X", "acceptTerms", true));
        assertThat(dup.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);

        var bad = call(HttpMethod.POST, "/api/auth/login", null, Map.of("email", s.email(), "password", "zle-haslo"));
        assertThat(bad.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void refreshTokenRotates() {
        String email = "r" + System.nanoTime() + "@test.pl";
        var reg = call(HttpMethod.POST, "/api/auth/register", null, Map.of("email", email, "password", "Passw0rd!", "displayName", "R", "acceptTerms", true));
        String refresh = reg.getBody().get("refreshToken").asText();
        var next = call(HttpMethod.POST, "/api/auth/refresh", null, Map.of("refreshToken", refresh));
        assertThat(next.getStatusCode()).isEqualTo(HttpStatus.OK);
        var reuse = call(HttpMethod.POST, "/api/auth/refresh", null, Map.of("refreshToken", refresh));
        assertThat(reuse.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void protectedEndpointsRequireAuthAndRole() {
        assertThat(call(HttpMethod.GET, "/api/plans", null, null).getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        Session user = register(false);
        assertThat(call(HttpMethod.GET, "/api/admin/stats", user.token(), null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.GET, "/api/trainer/clients", user.token(), null).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(call(HttpMethod.GET, "/api/admin/stats", admin().token(), null).getStatusCode()).isEqualTo(HttpStatus.OK);
    }

    @Test
    void seededExercisesCanBeFilteredByMuscle() {
        Session s = register(false);
        var all = call(HttpMethod.GET, "/api/exercises?size=100", s.token(), null).getBody();
        assertThat(all.get("totalElements").asInt()).isGreaterThan(40);

        var chest = call(HttpMethod.GET, "/api/exercises?muscle=chest&size=100", s.token(), null).getBody();
        assertThat(chest.get("content")).isNotEmpty();
        for (JsonNode ex : chest.get("content")) {
            boolean hasChest = false;
            for (JsonNode m : ex.get("muscles")) hasChest |= m.get("muscleCode").asText().equals("chest");
            assertThat(hasChest).as(ex.get("name").asText()).isTrue();
        }
        assertThat(call(HttpMethod.GET, "/api/muscles", s.token(), null).getBody().size()).isEqualTo(22);
    }

    @Test
    void userProposedExerciseGoesThroughModeration() {
        Session author = register(false), other = register(false), admin = admin();
        Map<String, Object> body = Map.of("name", "Moje ćwiczenie " + System.nanoTime(), "equipment", "DUMBBELL",
                "difficulty", "BEGINNER", "category", "STRENGTH",
                "muscles", List.of(Map.of("muscleCode", "biceps", "role", "PRIMARY")));

        var created = call(HttpMethod.POST, "/api/exercises", author.token(), body);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(created.getBody().get("status").asText()).isEqualTo("PENDING");
        long id = created.getBody().get("id").asLong();

        assertThat(call(HttpMethod.GET, "/api/exercises/" + id, other.token(), null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(call(HttpMethod.POST, "/api/admin/exercises/" + id + "/approve", author.token(), null).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN);

        var approved = call(HttpMethod.POST, "/api/admin/exercises/" + id + "/approve", admin.token(), null);
        assertThat(approved.getBody().get("status").asText()).isEqualTo("APPROVED");
        assertThat(call(HttpMethod.GET, "/api/exercises/" + id, other.token(), null).getStatusCode()).isEqualTo(HttpStatus.OK);

        // zatwierdzonego użytkownik już nie edytuje
        assertThat(call(HttpMethod.PUT, "/api/exercises/" + id, author.token(), body).getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void exerciseVideoUrlIsStoredAndValidated() {
        Session s = register(false);
        java.util.function.Function<String, Map<String, Object>> body = url -> Map.of("name", "Z wideo " + System.nanoTime(), "equipment", "DUMBBELL",
                "difficulty", "BEGINNER", "category", "STRENGTH", "videoUrl", url,
                "muscles", List.of(Map.of("muscleCode", "biceps", "role", "PRIMARY")));

        var ok = call(HttpMethod.POST, "/api/exercises", s.token(), body.apply("https://www.youtube.com/watch?v=abc123"));
        assertThat(ok.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(ok.getBody().get("videoUrl").asText()).isEqualTo("https://www.youtube.com/watch?v=abc123");

        // niebezpieczne schematy są odrzucane
        assertThat(call(HttpMethod.POST, "/api/exercises", s.token(), body.apply("javascript:alert(1)")).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        // pusty adres = brak wideo
        var empty = call(HttpMethod.POST, "/api/exercises", s.token(), body.apply(""));
        assertThat(empty.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(empty.getBody().path("videoUrl").asText("")).isEmpty();
    }

    @Test
    void exerciseValidation() {
        Session s = register(false);
        var noPrimary = call(HttpMethod.POST, "/api/exercises", s.token(), Map.of("name", "Bez głównego", "equipment", "BARBELL",
                "difficulty", "BEGINNER", "category", "STRENGTH",
                "muscles", List.of(Map.of("muscleCode", "biceps", "role", "SECONDARY"))));
        assertThat(noPrimary.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        var unknown = call(HttpMethod.POST, "/api/exercises", s.token(), Map.of("name", "X", "equipment", "BARBELL",
                "difficulty", "BEGINNER", "category", "STRENGTH",
                "muscles", List.of(Map.of("muscleCode", "nie-ma", "role", "PRIMARY"))));
        assertThat(unknown.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }
}
