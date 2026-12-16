package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.domain.*;
import com.trainingplan.dto.WorkoutDtos.*;
import com.trainingplan.repo.*;
import com.trainingplan.security.AuthUser;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class WorkoutService {
    private final WorkoutSessionRepository sessions;
    private final WorkoutSetRepository setRepo;
    private final TrainingDayRepository days;
    private final ExerciseRepository exercises;
    private final UserRepository users;
    private final AccessService access;

    /** Starts a workout: from a plan day (sets pre-filled) or an empty, "free" one. */
    public WorkoutDto start(StartWorkoutRequest req, AuthUser me) {
        WorkoutSession s = new WorkoutSession();
        s.setUser(users.getReferenceById(me.id()));
        if (req.dayId() != null) {
            TrainingDay day = days.findById(req.dayId()).orElseThrow(() -> ApiException.notFound("Day"));
            if (!day.getPlan().getOwner().getId().equals(me.id())) throw ApiException.notFound("Day");
            s.setPlan(day.getPlan());
            s.setDayName(day.getName());
            for (DayExercise de : day.getExercises()) {
                BigDecimal last = lastWeight(me.id(), de.getExercise().getId());
                BigDecimal weight = last != null ? last : de.getTargetWeight();
                for (int n = 1; n <= de.getSets(); n++) {
                    WorkoutSet ws = new WorkoutSet();
                    ws.setSession(s);
                    ws.setExercise(de.getExercise());
                    ws.setExercisePosition(de.getPosition());
                    ws.setSetNumber(n);
                    ws.setPlannedReps(de.getRepsMax());
                    ws.setWeight(weight);
                    s.getSets().add(ws);
                }
            }
        } else {
            s.setDayName(req.name() != null && !req.name().isBlank() ? req.name().trim() : I18n.t("Free workout"));
        }
        return toDto(sessions.save(s));
    }

    @Transactional(readOnly = true)
    public WorkoutDto get(Long id, AuthUser me) {
        WorkoutSession s = load(id);
        access.requireAccessToUser(me, s.getUser().getId());
        return toDto(s);
    }

    @Transactional(readOnly = true)
    public Page<WorkoutSummaryDto> list(Long userId, Pageable pageable) {
        return sessions.findByUserIdOrderByStartedAtDesc(userId, pageable).map(this::toSummary);
    }

    public WorkoutDto update(Long id, UpdateWorkoutRequest req, AuthUser me) {
        WorkoutSession s = load(id);
        if (!s.getUser().getId().equals(me.id())) throw ApiException.notFound("Workout");
        Set<Long> ids = req.sets().stream().map(SetRequest::exerciseId).collect(Collectors.toSet());
        Map<Long, Exercise> found = exercises.findAllById(ids).stream().collect(Collectors.toMap(Exercise::getId, Function.identity()));
        if (!found.keySet().containsAll(ids)) throw ApiException.badRequest(I18n.t("Unknown exercise in set"));

        s.setNotes(req.notes() == null || req.notes().isBlank() ? null : req.notes().trim());
        s.getSets().clear();
        for (SetRequest r : req.sets()) {
            WorkoutSet ws = new WorkoutSet();
            ws.setSession(s);
            ws.setExercise(found.get(r.exerciseId()));
            ws.setExercisePosition(r.exercisePosition());
            ws.setSetNumber(r.setNumber());
            ws.setPlannedReps(r.plannedReps());
            ws.setReps(r.reps());
            ws.setWeight(r.weight());
            ws.setRpe(r.rpe());
            ws.setCompleted(r.completed());
            s.getSets().add(ws);
        }
        if (req.finish() && s.getFinishedAt() == null) s.setFinishedAt(Instant.now());
        sessions.flush();
        return toDto(s);
    }

    /**
     * Saves (upserts) a single set – the client sends only what changed instead of the whole session.
     * A set is identified by the triple (exercise, position, set number).
     */
    public SetDto saveSet(Long sessionId, SetRequest r, AuthUser me) {
        WorkoutSession s = load(sessionId);
        if (!s.getUser().getId().equals(me.id())) throw ApiException.notFound("Workout");
        Exercise ex = exercises.findById(r.exerciseId()).orElseThrow(() -> ApiException.badRequest(I18n.t("Unknown exercise in set")));
        WorkoutSet ws = s.getSets().stream()
                .filter(x -> x.getExercise().getId().equals(r.exerciseId()) && x.getExercisePosition() == r.exercisePosition()
                        && x.getSetNumber() == r.setNumber())
                .findFirst().orElse(null);
        if (ws == null) {
            ws = new WorkoutSet();
            ws.setSession(s);
            ws.setExercise(ex);
            ws.setExercisePosition(r.exercisePosition());
            ws.setSetNumber(r.setNumber());
            s.getSets().add(ws);
        }
        ws.setPlannedReps(r.plannedReps());
        ws.setReps(r.reps());
        ws.setWeight(r.weight());
        ws.setRpe(r.rpe());
        ws.setCompleted(r.completed());
        sessions.flush();
        WorkoutSet saved = ws;
        return new SetDto(saved.getId(), ex.getId(), ex.displayName(), ex.getVideoUrl(), saved.getExercisePosition(), saved.getSetNumber(),
                saved.getPlannedReps(), saved.getReps(), saved.getWeight(), saved.getRpe(), saved.isCompleted());
    }

    public WorkoutDto finish(Long id, FinishWorkoutRequest req, AuthUser me) {
        WorkoutSession s = load(id);
        if (!s.getUser().getId().equals(me.id())) throw ApiException.notFound("Workout");
        if (req != null && req.notes() != null) s.setNotes(req.notes().isBlank() ? null : req.notes().trim());
        if (s.getFinishedAt() == null) s.setFinishedAt(Instant.now());
        return toDto(s);
    }

    /** All of a user's workouts (data export). */
    @Transactional(readOnly = true)
    public List<WorkoutDto> allFor(Long userId) {
        return sessions.findByUserIdOrderByStartedAtDesc(userId, Pageable.unpaged()).map(this::toDto).getContent();
    }

    public void delete(Long id, AuthUser me) {
        WorkoutSession s = load(id);
        if (!s.getUser().getId().equals(me.id())) throw ApiException.notFound("Workout");
        sessions.delete(s);
    }

    private WorkoutSession load(Long id) {
        return sessions.findById(id).orElseThrow(() -> ApiException.notFound("Workout"));
    }

    private BigDecimal lastWeight(Long userId, Long exerciseId) {
        List<WorkoutSet> last = setRepo.findLastForExercise(userId, exerciseId, Pageable.ofSize(1));
        return last.isEmpty() ? null : last.get(0).getWeight();
    }

    static double volume(Collection<WorkoutSet> sets) {
        return sets.stream().filter(x -> x.isCompleted() && x.getWeight() != null && x.getReps() != null)
                .mapToDouble(x -> x.getWeight().doubleValue() * x.getReps()).sum();
    }

    private WorkoutDto toDto(WorkoutSession s) {
        List<SetDto> sets = s.getSets().stream()
                .sorted(Comparator.comparingInt(WorkoutSet::getExercisePosition).thenComparingInt(WorkoutSet::getSetNumber))
                .map(x -> new SetDto(x.getId(), x.getExercise().getId(), x.getExercise().displayName(), x.getExercise().getVideoUrl(), x.getExercisePosition(),
                        x.getSetNumber(), x.getPlannedReps(), x.getReps(), x.getWeight(), x.getRpe(), x.isCompleted()))
                .toList();
        return new WorkoutDto(s.getId(), s.getPlan() == null ? null : s.getPlan().getId(),
                s.getPlan() == null ? null : s.getPlan().getName(), s.getDayName(), s.getStartedAt(), s.getFinishedAt(),
                s.getNotes(), sets, volume(s.getSets()), (int) s.getSets().stream().filter(WorkoutSet::isCompleted).count());
    }

    private WorkoutSummaryDto toSummary(WorkoutSession s) {
        long exerciseCount = s.getSets().stream().map(x -> x.getExercise().getId()).distinct().count();
        return new WorkoutSummaryDto(s.getId(), s.getPlan() == null ? null : s.getPlan().getName(), s.getDayName(),
                s.getStartedAt(), s.getFinishedAt(), (int) exerciseCount,
                (int) s.getSets().stream().filter(WorkoutSet::isCompleted).count(), volume(s.getSets()));
    }
}
