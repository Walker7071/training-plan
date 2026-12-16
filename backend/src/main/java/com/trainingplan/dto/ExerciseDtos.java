package com.trainingplan.dto;

import com.trainingplan.domain.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class ExerciseDtos {
    private ExerciseDtos() {}

    public record MuscleDto(Long id, String code, String namePl, String nameEn, String region) {}

    public record ExerciseMuscleDto(String muscleCode, String muscleName, MuscleRole role) {}

    /** {@code name/description/instructions} are localized for the request; the {@code *En/*Pl} fields are the raw stored texts (for the admin form). */
    public record ExerciseDto(Long id, String name, String description, String instructions, String nameEn, String descriptionEn, String instructionsEn,
                              String namePl, String descriptionPl, String instructionsPl, String videoUrl, String imageUrl, Equipment equipment,
                              Difficulty difficulty, ExerciseCategory category, ApprovalStatus status,
                              String rejectionReason, Long createdById, String createdByName,
                              List<ExerciseMuscleDto> muscles) {}

    public record MuscleAssignment(@NotBlank String muscleCode, @NotNull MuscleRole role) {}

    public record ExerciseRequest(
            @NotBlank @Size(max = 150) String name,
            @Size(max = 2000) String description,
            @Size(max = 4000) String instructions,
            @Size(max = 150) String namePl,
            @Size(max = 2000) String descriptionPl,
            @Size(max = 4000) String instructionsPl,
            @Size(max = 500) @Pattern(regexp = "^(https?://[^\\s]+)?$", message = "Enter a valid http(s):// address") String videoUrl,
            @NotNull Equipment equipment,
            @NotNull Difficulty difficulty,
            @NotNull ExerciseCategory category,
            @NotEmpty(message = "Select at least one muscle") @Valid List<MuscleAssignment> muscles) {}

    public record RejectRequest(@Size(max = 500) String reason) {}
}
