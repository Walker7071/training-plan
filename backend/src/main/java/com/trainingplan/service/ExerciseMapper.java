package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.domain.Exercise;
import com.trainingplan.domain.ExerciseMuscle;
import com.trainingplan.domain.Muscle;
import com.trainingplan.domain.User;
import com.trainingplan.dto.ExerciseDtos.ExerciseDto;
import com.trainingplan.dto.ExerciseDtos.ExerciseMuscleDto;
import com.trainingplan.dto.ExerciseDtos.MuscleDto;
import com.trainingplan.infra.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.List;

@Component
@RequiredArgsConstructor
public class ExerciseMapper {
    private final StorageService storage;


    public List<ExerciseMuscleDto> muscles(Exercise e) {
        return e.getMuscles().stream()
                .sorted(Comparator.comparing(ExerciseMuscle::getRole).thenComparing(em -> em.getMuscle().getSortOrder()))
                .map(em -> new ExerciseMuscleDto(em.getMuscle().getCode(), I18n.pick(em.getMuscle().getNameEn(), em.getMuscle().getNamePl()), em.getRole()))
                .toList();
    }

    public ExerciseDto toDto(Exercise e) {
        User cb = e.getCreatedBy();
        return new ExerciseDto(e.getId(), I18n.pick(e.getName(), e.getNamePl()), I18n.pick(e.getDescription(), e.getDescriptionPl()), I18n.pick(e.getInstructions(), e.getInstructionsPl()),
                e.getName(), e.getDescription(), e.getInstructions(), e.getNamePl(), e.getDescriptionPl(), e.getInstructionsPl(), e.getVideoUrl(), e.getImageKey() == null ? null : storage.publicUrl(e.getImageKey()), e.getEquipment(),
                e.getDifficulty(), e.getCategory(), e.getStatus(), e.getRejectionReason(),
                cb == null ? null : cb.getId(), cb == null ? null : cb.getDisplayName(), muscles(e));
    }

    public MuscleDto toDto(Muscle m) {
        return new MuscleDto(m.getId(), m.getCode(), m.getNamePl(), m.getNameEn(), m.getRegion());
    }
}
