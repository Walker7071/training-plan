package com.trainingplan.web;

import com.trainingplan.dto.MeasurementDtos.*;
import com.trainingplan.dto.StatsDtos.*;
import com.trainingplan.dto.WorkoutDtos.*;
import com.trainingplan.security.AuthUser;
import com.trainingplan.service.AccessService;
import com.trainingplan.service.MeasurementService;
import com.trainingplan.service.StatsService;
import com.trainingplan.service.WorkoutService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Dziennik treningowy, statystyki i pomiary ciała zalogowanego użytkownika. */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class WorkoutController {
    private final WorkoutService workouts;
    private final StatsService stats;
    private final MeasurementService measurements;
    private final AccessService access;

    @PostMapping("/workouts")
    @ResponseStatus(HttpStatus.CREATED)
    public WorkoutDto start(@Valid @RequestBody StartWorkoutRequest req, @AuthenticationPrincipal AuthUser me) {
        return workouts.start(req, me);
    }

    @GetMapping("/workouts")
    public Page<WorkoutSummaryDto> list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size,
                                        @AuthenticationPrincipal AuthUser me) {
        return workouts.list(me.id(), PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
    }

    @GetMapping("/workouts/{id}")
    public WorkoutDto get(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return workouts.get(id, me);
    }

    @PutMapping("/workouts/{id}")
    public WorkoutDto update(@PathVariable Long id, @Valid @RequestBody UpdateWorkoutRequest req, @AuthenticationPrincipal AuthUser me) {
        return workouts.update(id, req, me);
    }

    /** Zapis pojedynczej serii (upsert) – bez przesyłania całej sesji. */
    @PutMapping("/workouts/{id}/sets")
    public SetDto saveSet(@PathVariable Long id, @Valid @RequestBody SetRequest req, @AuthenticationPrincipal AuthUser me) {
        return workouts.saveSet(id, req, me);
    }

    @PostMapping("/workouts/{id}/finish")
    public WorkoutDto finish(@PathVariable Long id, @Valid @RequestBody(required = false) FinishWorkoutRequest req,
                             @AuthenticationPrincipal AuthUser me) {
        return workouts.finish(id, req, me);
    }

    @DeleteMapping("/workouts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        workouts.delete(id, me);
    }

    // statystyki (userId opcjonalne – trener może podejrzeć podopiecznego)
    @GetMapping("/stats/overview")
    public OverviewDto overview(@RequestParam(required = false) Long userId, @AuthenticationPrincipal AuthUser me) {
        return stats.overview(target(userId, me));
    }

    @GetMapping("/stats/exercises/{exerciseId}")
    public List<ExercisePoint> progress(@PathVariable Long exerciseId, @RequestParam(required = false) Long userId,
                                        @AuthenticationPrincipal AuthUser me) {
        return stats.exerciseProgress(target(userId, me), exerciseId);
    }

    @GetMapping("/stats/records")
    public List<RecordDto> records(@RequestParam(required = false) Long userId, @AuthenticationPrincipal AuthUser me) {
        return stats.records(target(userId, me), 50);
    }

    // pomiary ciała
    @GetMapping("/measurements")
    public List<MeasurementDto> measurements(@RequestParam(required = false) Long userId, @AuthenticationPrincipal AuthUser me) {
        return measurements.list(target(userId, me));
    }

    @PostMapping("/measurements")
    @ResponseStatus(HttpStatus.CREATED)
    public MeasurementDto addMeasurement(@Valid @RequestBody MeasurementRequest req, @AuthenticationPrincipal AuthUser me) {
        return measurements.create(me.id(), req);
    }

    @PutMapping("/measurements/{id}")
    public MeasurementDto updateMeasurement(@PathVariable Long id, @Valid @RequestBody MeasurementRequest req, @AuthenticationPrincipal AuthUser me) {
        return measurements.update(me.id(), id, req);
    }

    @DeleteMapping("/measurements/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMeasurement(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        measurements.delete(me.id(), id);
    }

    private Long target(Long userId, AuthUser me) {
        if (userId == null || userId.equals(me.id())) return me.id();
        access.requireAccessToUser(me, userId);
        return userId;
    }
}
