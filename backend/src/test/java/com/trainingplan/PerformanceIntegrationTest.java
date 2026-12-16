package com.trainingplan;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Exercise catalog cache, per-set saving and asynchronous export. */
class PerformanceIntegrationTest extends IntegrationTest {

    @Test
    void catalogCacheIsInvalidatedOnWrite() {
        Session admin = admin();
        String name = "CacheTest" + UUID.randomUUID().toString().substring(0, 8);
        String q = "/api/exercises?q=" + name; // no spaces: TestRestTemplate double-encodes %20
        assertThat(call(HttpMethod.GET, q, admin.token(), null).getBody().get("totalElements").asInt()).isZero();
        // repeated (served from cache) still zero
        assertThat(call(HttpMethod.GET, q, admin.token(), null).getBody().get("totalElements").asInt()).isZero();

        call(HttpMethod.POST, "/api/exercises", admin.token(), Map.of("name", name, "equipment", "DUMBBELL", "difficulty", "BEGINNER",
                "category", "STRENGTH", "muscles", List.of(Map.of("muscleCode", "biceps", "role", "PRIMARY"))));
        // after the write the cache was cleared, so the new exercise is visible immediately
        assertThat(call(HttpMethod.GET, q, admin.token(), null).getBody().get("totalElements").asInt()).isEqualTo(1);
    }

    @Test
    void musclesAreServedConsistently() {
        Session s = register(false);
        JsonNode first = call(HttpMethod.GET, "/api/muscles", s.token(), null).getBody();
        JsonNode second = call(HttpMethod.GET, "/api/muscles", s.token(), null).getBody();
        assertThat(first).isNotEmpty();
        assertThat(second).isEqualTo(first);
    }

    @Test
    void singleSetSaveAndFinish() {
        Session s = register(false);
        long exerciseId = call(HttpMethod.GET, "/api/exercises?size=1", s.token(), null).getBody().get("content").get(0).get("id").asLong();
        long workoutId = call(HttpMethod.POST, "/api/workouts", s.token(), Map.of("name", "Szybki trening")).getBody().get("id").asLong();

        var set = Map.<String, Object>of("exerciseId", exerciseId, "exercisePosition", 0, "setNumber", 1, "reps", 8, "weight", 60, "completed", true);
        var saved = call(HttpMethod.PUT, "/api/workouts/" + workoutId + "/sets", s.token(), set);
        assertThat(saved.getStatusCode()).isEqualTo(HttpStatus.OK);
        long setId = saved.getBody().get("id").asLong();

        // the same set again = an update, not a duplicate
        var again = call(HttpMethod.PUT, "/api/workouts/" + workoutId + "/sets", s.token(),
                Map.<String, Object>of("exerciseId", exerciseId, "exercisePosition", 0, "setNumber", 1, "reps", 10, "weight", 62.5, "completed", true));
        assertThat(again.getBody().get("id").asLong()).isEqualTo(setId);

        var workout = call(HttpMethod.GET, "/api/workouts/" + workoutId, s.token(), null).getBody();
        assertThat(workout.get("sets")).hasSize(1);
        assertThat(workout.get("sets").get(0).get("reps").asInt()).isEqualTo(10);

        // someone else's session – 404
        assertThat(call(HttpMethod.PUT, "/api/workouts/" + workoutId + "/sets", register(false).token(), set).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);

        var finished = call(HttpMethod.POST, "/api/workouts/" + workoutId + "/finish", s.token(), Map.of("notes", "Went well"));
        assertThat(finished.getBody().has("finishedAt")).isTrue();
        assertThat(finished.getBody().get("totalVolume").asDouble()).isEqualTo(625.0);
    }

    @Test
    void exportRunsOnDedicatedPool() {
        Session s = register(false);
        long planId = call(HttpMethod.POST, "/api/plans", s.token(), Map.of("name", "Plan do eksportu")).getBody().get("id").asLong();
        for (String format : List.of("pdf", "docx", "txt")) {
            var res = download("/api/plans/" + planId + "/export?format=" + format, s.token());
            assertThat(res.getStatusCode()).as(format).isEqualTo(HttpStatus.OK);
            assertThat(res.getBody()).isNotEmpty();
        }
        assertThat(download("/api/plans/" + planId + "/export?format=pdf", register(false).token()).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}
