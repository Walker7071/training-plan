package com.trainingplan.service;

import com.trainingplan.domain.DayExercise;
import com.trainingplan.domain.TrainingDay;
import com.trainingplan.domain.TrainingPlan;
import com.trainingplan.dto.PlanDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class PlanMapper {
    private final ExerciseMapper exerciseMapper;

    public PlanDto toDto(TrainingPlan p, boolean includeToken) {
        return new PlanDto(p.getId(), p.getName(), p.getDescription(), p.getOwner().getId(), p.getOwner().getDisplayName(),
                p.getCreatedBy() == null ? null : p.getCreatedBy().getDisplayName(),
                includeToken ? p.getShareToken() : null, p.getCreatedAt(), p.getUpdatedAt(),
                p.getDays().stream().sorted(java.util.Comparator.comparingInt(TrainingDay::getPosition)).map(this::toDto).toList());
    }

    public DayDto toDto(TrainingDay d) {
        return new DayDto(d.getId(), d.getName(), d.getPosition(), d.getNotes(),
                d.getExercises().stream().sorted(java.util.Comparator.comparingInt(DayExercise::getPosition)).map(this::toDto).toList());
    }

    public DayExerciseDto toDto(DayExercise de) {
        return new DayExerciseDto(de.getId(), de.getExercise().getId(), de.getExercise().displayName(), de.getExercise().getVideoUrl(),
                exerciseMapper.muscles(de.getExercise()), de.getPosition(), de.getSets(), de.getRepsMin(), de.getRepsMax(),
                de.getRestSeconds(), de.getTargetWeight(), de.getTargetRpe(), de.getSupersetGroup(), de.getNotes());
    }

    public PlanSummaryDto toSummary(TrainingPlan p) {
        int exercises = p.getDays().stream().mapToInt(d -> d.getExercises().size()).sum();
        return new PlanSummaryDto(p.getId(), p.getName(), p.getDescription(), p.getDays().size(), exercises,
                p.getOwner().getId(), p.getOwner().getDisplayName(),
                p.getCreatedBy() == null ? null : p.getCreatedBy().getDisplayName(),
                p.getShareToken() != null, p.getUpdatedAt());
    }
}
