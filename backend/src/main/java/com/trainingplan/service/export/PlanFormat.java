package com.trainingplan.service.export;

import com.trainingplan.domain.MuscleRole;
import com.trainingplan.dto.ExerciseDtos.ExerciseMuscleDto;
import com.trainingplan.dto.PlanDtos.DayDto;
import com.trainingplan.dto.PlanDtos.DayExerciseDto;
import com.trainingplan.dto.PlanDtos.PlanDto;
import com.trainingplan.i18n.I18n;

import java.util.List;
import java.util.stream.Collectors;

/** Shared formatting of plan fields for all exporters. */
public final class PlanFormat {
    private PlanFormat() {}

    public static String owner(PlanDto plan) {
        return I18n.t("Owner: %s", plan.ownerName()) + (plan.createdByName() != null ? "  •  " + I18n.t("Prepared by: %s", plan.createdByName()) : "");
    }

    public static String meta(PlanDto plan) {
        return owner(plan) + "  •  " + I18n.t("Training days: %s", plan.days().size());
    }

    public static String dayTitle(DayDto day) {
        return I18n.t("Day %s", day.position() + 1) + " – " + day.name();
    }

    public static String noExercises() {
        return I18n.t("No exercises.");
    }

    public static String[] heads() {
        return new String[]{"#", I18n.t("Exercise"), I18n.t("Sets × reps"), I18n.t("Rest"), I18n.t("Load"), I18n.t("Muscles")};
    }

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
        return e.supersetGroup() == null ? "" : I18n.t(" [superset %s]", e.supersetGroup());
    }

    public static String safeFileName(String name) {
        String base = java.text.Normalizer.normalize(name.replace('ł', 'l').replace('Ł', 'L'), java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replaceAll("[^A-Za-z0-9]+", "-").replaceAll("(^-|-$)", "");
        return base.isEmpty() ? "training-plan" : base.toLowerCase();
    }
}
