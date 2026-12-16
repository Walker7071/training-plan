package com.trainingplan.service.export;

import com.trainingplan.domain.MuscleRole;
import com.trainingplan.dto.ExerciseDtos.ExerciseMuscleDto;
import com.trainingplan.dto.PlanDtos.DayExerciseDto;

import java.util.List;
import java.util.stream.Collectors;

/** Wspólne formatowanie pól planu dla wszystkich eksporterów. */
public final class PlanFormat {
    private PlanFormat() {}

    public static String sets(DayExerciseDto e) {
        String reps = e.repsMin() == e.repsMax() ? String.valueOf(e.repsMin()) : e.repsMin() + "–" + e.repsMax();
        return e.sets() + " × " + reps;
    }

    public static String rest(DayExerciseDto e) {
        return e.restSeconds() == null ? "–" : e.restSeconds() + " s";
    }

    public static String load(DayExerciseDto e) {
        StringBuilder sb = new StringBuilder();
        if (e.targetWeight() != null) sb.append(e.targetWeight().stripTrailingZeros().toPlainString()).append(" kg");
        if (e.targetRpe() != null) {
            if (sb.length() > 0) sb.append(", ");
            sb.append("RPE ").append(e.targetRpe().stripTrailingZeros().toPlainString());
        }
        return sb.length() == 0 ? "–" : sb.toString();
    }

    public static String primaryMuscles(DayExerciseDto e) {
        return names(e.muscles(), MuscleRole.PRIMARY);
    }

    public static String secondaryMuscles(DayExerciseDto e) {
        return names(e.muscles(), MuscleRole.SECONDARY);
    }

    private static String names(List<ExerciseMuscleDto> muscles, MuscleRole role) {
        String s = muscles.stream().filter(m -> m.role() == role).map(ExerciseMuscleDto::muscleName).collect(Collectors.joining(", "));
        return s.isEmpty() ? "–" : s;
    }

    public static String superset(DayExerciseDto e) {
        return e.supersetGroup() == null ? "" : " [superseria " + e.supersetGroup() + "]";
    }

    public static String safeFileName(String name) {
        String base = java.text.Normalizer.normalize(name.replace('ł', 'l').replace('Ł', 'L'), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replaceAll("[^A-Za-z0-9]+", "-").replaceAll("(^-|-$)", "");
        return base.isEmpty() ? "plan-treningowy" : base.toLowerCase();
    }
}
