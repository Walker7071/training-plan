package com.trainingplan;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class PlanWorkoutTrainerIntegrationTest extends IntegrationTest {

    private long exerciseId(Session s, String name) {
        var res = call(HttpMethod.GET, "/api/exercises?size=100", s.token(), null).getBody();
        for (JsonNode e : res.get("content")) if (e.get("name").asText().equals(name)) return e.get("id").asLong();
        throw new AssertionError("exercise not found: " + name);
    }

    private Map<String, Object> dayEx(long exerciseId, int sets, int min, int max) {
        return Map.of("exerciseId", exerciseId, "sets", sets, "repsMin", min, "repsMax", max, "restSeconds", 90);
    }

    @Test
    void planLifecycleAnalysisAndExport() {
        Session s = register(false);
        var plan = call(HttpMethod.POST, "/api/plans/from-template/ppl", s.token(), null);
        assertThat(plan.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long planId = plan.getBody().get("id").asLong();
        assertThat(plan.getBody().get("days")).hasSize(3);
        assertThat(plan.getBody().get("days").get(0).get("exercises").size()).isGreaterThan(3);

        // own day + editing exercises
        long bench = exerciseId(s, "Barbell bench press");
        var withDay = call(HttpMethod.POST, "/api/plans/" + planId + "/days", s.token(),
                Map.of("name", "Extra day", "exercises", List.of(dayEx(bench, 3, 8, 10))));
        assertThat(withDay.getBody().get("days")).hasSize(4);

        // reordering days
        List<Long> ids = new ArrayList<>();
        for (JsonNode d : withDay.getBody().get("days")) ids.add(0, d.get("id").asLong());
        var reordered = call(HttpMethod.PUT, "/api/plans/" + planId + "/days-order", s.token(), Map.of("dayIds", ids));
        assertThat(reordered.getBody().get("days").get(0).get("id").asLong()).isEqualTo(ids.get(0));

        // invalid data
        var badReps = call(HttpMethod.POST, "/api/plans/" + planId + "/days", s.token(),
                Map.of("name", "Bad", "exercises", List.of(dayEx(bench, 3, 12, 8))));
        assertThat(badReps.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        // volume analysis
        var volume = call(HttpMethod.GET, "/api/plans/" + planId + "/muscle-volume", s.token(), null).getBody();
        assertThat(volume.get("total").get("chest").asDouble()).isGreaterThan(0);
        assertThat(volume.get("insights")).isNotEmpty();

        // export
        var pdf = download("/api/plans/" + planId + "/export?format=pdf", s.token());
        assertThat(new String(pdf.getBody(), 0, 4, StandardCharsets.US_ASCII)).isEqualTo("%PDF");
        var docx = download("/api/plans/" + planId + "/export?format=docx", s.token());
        assertThat(new String(docx.getBody(), 0, 2, StandardCharsets.US_ASCII)).isEqualTo("PK");
        var txt = download("/api/plans/" + planId + "/export?format=txt", s.token());
        assertThat(new String(txt.getBody(), StandardCharsets.UTF_8)).contains("Push", "Barbell bench press", "DAY 1");
        assertThat(download("/api/plans/" + planId + "/export?format=xls", s.token()).getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);

        // user isolation
        Session other = register(false);
        assertThat(call(HttpMethod.GET, "/api/plans/" + planId, other.token(), null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        // sharing by link and cloning
        var shared = call(HttpMethod.POST, "/api/plans/" + planId + "/share", s.token(), null).getBody();
        String token = shared.get("shareToken").asText();
        var pub = call(HttpMethod.GET, "/api/public/plans/" + token, null, null);
        assertThat(pub.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(pub.getBody().has("shareToken")).isFalse();
        var cloned = call(HttpMethod.POST, "/api/plans/clone/" + token, other.token(), null);
        assertThat(cloned.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(cloned.getBody().get("ownerId").asLong()).isEqualTo(other.id());
        call(HttpMethod.DELETE, "/api/plans/" + planId + "/share", s.token(), null);
        assertThat(call(HttpMethod.GET, "/api/public/plans/" + token, null, null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void workoutLogProducesStatsAndRecords() {
        Session s = register(false);
        var plan = call(HttpMethod.POST, "/api/plans/from-template/fullbody", s.token(), null).getBody();
        long dayId = plan.get("days").get(0).get("id").asLong();

        var workout = call(HttpMethod.POST, "/api/workouts", s.token(), Map.of("dayId", dayId));
        assertThat(workout.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        JsonNode w = workout.getBody();
        assertThat(w.get("sets").size()).isGreaterThan(5);

        List<Map<String, Object>> sets = new ArrayList<>();
        for (JsonNode set : w.get("sets")) {
            sets.add(Map.of("exerciseId", set.get("exerciseId").asLong(), "exercisePosition", set.get("exercisePosition").asInt(),
                    "setNumber", set.get("setNumber").asInt(), "reps", 8, "weight", 60.5, "completed", true));
        }
        long id = w.get("id").asLong();
        var done = call(HttpMethod.PUT, "/api/workouts/" + id, s.token(), Map.of("finish", true, "sets", sets, "notes", "Went well"));
        assertThat(done.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(done.getBody().get("finishedAt").isNull()).isFalse();
        assertThat(done.getBody().get("totalVolume").asDouble()).isEqualTo(sets.size() * 8 * 60.5);

        var overview = call(HttpMethod.GET, "/api/stats/overview", s.token(), null).getBody();
        assertThat(overview.get("workoutsTotal").asInt()).isEqualTo(1);
        assertThat(overview.get("workoutsThisWeek").asInt()).isEqualTo(1);
        assertThat(overview.get("records")).isNotEmpty();
        assertThat(overview.get("muscleVolume30d").size()).isGreaterThan(0);

        // the next workout suggests the last used weight
        var next = call(HttpMethod.POST, "/api/workouts", s.token(), Map.of("dayId", dayId)).getBody();
        assertThat(next.get("sets").get(0).get("weight").asDouble()).isEqualTo(60.5);

        long exId = w.get("sets").get(0).get("exerciseId").asLong();
        var progress = call(HttpMethod.GET, "/api/stats/exercises/" + exId, s.token(), null).getBody();
        assertThat(progress).hasSize(1);
        assertThat(progress.get(0).get("estOneRm").asDouble()).isGreaterThan(60.5);

        // someone else's workout is not visible
        assertThat(call(HttpMethod.GET, "/api/workouts/" + id, register(false).token(), null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void trainerClientFlow() {
        Session trainer = register(true), client = register(false), stranger = register(true);

        // invitation
        var invite = call(HttpMethod.POST, "/api/trainer/clients/invite", trainer.token(), Map.of("email", client.email()));
        assertThat(invite.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        long relId = invite.getBody().get("id").asLong();
        assertThat(call(HttpMethod.POST, "/api/trainer/clients/invite", trainer.token(), Map.of("email", client.email())).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);

        // before acceptance the trainer has no access
        assertThat(call(HttpMethod.POST, "/api/trainer/clients/" + client.id() + "/plans", trainer.token(), Map.of("name", "Plan")).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);

        assertThat(call(HttpMethod.GET, "/api/relations/invitations", client.token(), null).getBody()).hasSize(1);
        assertThat(call(HttpMethod.POST, "/api/relations/" + relId + "/respond", stranger.token(), Map.of("accept", true)).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(call(HttpMethod.POST, "/api/relations/" + relId + "/respond", client.token(), Map.of("accept", true)).getBody()
                .get("status").asText()).isEqualTo("ACTIVE");

        // the trainer creates a plan for the client and edits it
        var plan = call(HttpMethod.POST, "/api/trainer/clients/" + client.id() + "/plans", trainer.token(), Map.of("name", "Plan od trenera"));
        assertThat(plan.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(plan.getBody().get("ownerId").asLong()).isEqualTo(client.id());
        assertThat(plan.getBody().get("createdByName").asText()).isEqualTo("Test User");
        long planId = plan.getBody().get("id").asLong();
        assertThat(call(HttpMethod.POST, "/api/plans/" + planId + "/days", trainer.token(), Map.of("name", "Day 1")).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);

        // the client sees the plan; an unrelated trainer does not
        assertThat(call(HttpMethod.GET, "/api/plans", client.token(), null).getBody()).hasSize(1);
        assertThat(call(HttpMethod.GET, "/api/plans/" + planId, stranger.token(), null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        // the trainer sees the client's stats, an unrelated one does not
        assertThat(call(HttpMethod.GET, "/api/stats/overview?userId=" + client.id(), trainer.token(), null).getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(call(HttpMethod.GET, "/api/stats/overview?userId=" + client.id(), stranger.token(), null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        // ending the relationship removes access
        call(HttpMethod.DELETE, "/api/relations/" + relId, client.token(), null);
        assertThat(call(HttpMethod.GET, "/api/plans/" + planId, trainer.token(), null).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}
