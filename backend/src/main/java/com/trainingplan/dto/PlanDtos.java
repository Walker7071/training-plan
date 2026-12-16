package com.trainingplan.dto;

import com.trainingplan.dto.ExerciseDtos.ExerciseMuscleDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class PlanDtos {
    private PlanDtos() {}

    public record DayExerciseDto(Long id, Long exerciseId, String exerciseName, String videoUrl, List<ExerciseMuscleDto> muscles,
                                 int position, int sets, int repsMin, int repsMax, Integer restSeconds,
                                 BigDecimal targetWeight, BigDecimal targetRpe, Integer supersetGroup, String notes) {}

    public record DayDto(Long id, String name, int position, String notes, List<DayExerciseDto> exercises) {}

    public record PlanSummaryDto(Long id, String name, String description, int dayCount, int exerciseCount,
                                 Long ownerId, String ownerName, String createdByName, boolean shared, Instant updatedAt) {}

    public record PlanDto(Long id, String name, String description, Long ownerId, String ownerName,
                          String createdByName, String shareToken, Instant createdAt, Instant updatedAt,
                          List<DayDto> days) {}

    public record PlanRequest(@NotBlank @Size(max = 120) String name, @Size(max = 2000) String description) {}

    public record DayExerciseRequest(
            @NotNull Long exerciseId,
            @Min(1) @Max(20) int sets,
            @Min(1) @Max(100) int repsMin,
            @Min(1) @Max(100) int repsMax,
            @Min(0) @Max(900) Integer restSeconds,
            @DecimalMin("0") @DecimalMax("1000") BigDecimal targetWeight,
            @DecimalMin("1") @DecimalMax("10") BigDecimal targetRpe,
            @Min(1) @Max(20) Integer supersetGroup,
            @Size(max = 500) String notes) {}

    /** exercises == null means "do not change the exercises", an empty list clears the day. */
    public record DayRequest(@NotBlank @Size(max = 100) String name, @Size(max = 2000) String notes,
                             @Valid @Size(max = 40) List<DayExerciseRequest> exercises) {}

    public record ReorderRequest(@NotEmpty List<Long> dayIds) {}

    public record TemplateDto(String key, String name, String description, int days) {}

    public record Insight(String level, String message) {}

    /** Volume = number of sets; a primary muscle counts 1.0, a secondary one 0.5. */
    public record MuscleVolumeDto(Map<String, Double> total, Map<Long, Map<String, Double>> perDay,
                                  List<Insight> insights) {}
}
