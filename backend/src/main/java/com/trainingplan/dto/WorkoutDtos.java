package com.trainingplan.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class WorkoutDtos {
    private WorkoutDtos() {}

    public record SetDto(Long id, Long exerciseId, String exerciseName, String videoUrl, int exercisePosition, int setNumber,
                         Integer plannedReps, Integer reps, BigDecimal weight, BigDecimal rpe, boolean completed) {}

    public record WorkoutDto(Long id, Long planId, String planName, String dayName, Instant startedAt,
                             Instant finishedAt, String notes, List<SetDto> sets, double totalVolume,
                             int completedSets) {}

    public record WorkoutSummaryDto(Long id, String planName, String dayName, Instant startedAt, Instant finishedAt,
                                    int exerciseCount, int completedSets, double totalVolume) {}

    public record StartWorkoutRequest(Long dayId, @Size(max = 100) String name) {}

    public record SetRequest(@NotNull Long exerciseId, @Min(0) int exercisePosition, @Min(1) int setNumber,
                             @Min(0) Integer plannedReps, @Min(0) @Max(1000) Integer reps,
                             @DecimalMin("0") @DecimalMax("2000") BigDecimal weight,
                             @DecimalMin("0") @DecimalMax("10") BigDecimal rpe, boolean completed) {}

    public record FinishWorkoutRequest(@Size(max = 4000) String notes) {}

    public record UpdateWorkoutRequest(@Size(max = 4000) String notes, boolean finish,
                                       @NotNull @Valid @Size(max = 500) List<SetRequest> sets) {}
}
