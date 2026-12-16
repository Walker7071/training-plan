package com.trainingplan.service.export;

import com.trainingplan.dto.PlanDtos.DayDto;
import com.trainingplan.dto.PlanDtos.DayExerciseDto;
import com.trainingplan.dto.PlanDtos.PlanDto;
import com.trainingplan.i18n.I18n;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;

@Component
public class TxtPlanExporter implements PlanExporter {
    @Override
    public String format() {
        return "txt";
    }

    @Override
    public String contentType() {
        return "text/plain; charset=UTF-8";
    }

    @Override
    public byte[] export(PlanDto plan) {
        StringBuilder sb = new StringBuilder();
        String title = I18n.t("TRAINING PLAN: %s", plan.name());
        sb.append(title).append('\n');
        sb.append("=".repeat(Math.max(20, title.length()))).append('\n');
        if (plan.description() != null) sb.append(plan.description()).append('\n');
        sb.append(PlanFormat.owner(plan).replace("  •  ", "  |  "));
        sb.append("\n\n");

        for (DayDto day : plan.days()) {
            String header = I18n.t("DAY %s", day.position() + 1) + ": " + day.name();
            sb.append(header).append('\n').append("-".repeat(header.length())).append('\n');
            if (day.notes() != null) sb.append(I18n.t("Notes") + ": ").append(day.notes()).append('\n');
            if (day.exercises().isEmpty()) sb.append("(" + I18n.t("no exercises").toLowerCase() + ")\n");
            int n = 1;
            for (DayExerciseDto e : day.exercises()) {
                sb.append(String.format("%2d. %s%s%n", n++, e.exerciseName(), PlanFormat.superset(e)));
                sb.append("    " + I18n.t("Sets × reps") + ": ").append(PlanFormat.sets(e))
                        .append("  |  " + I18n.t("Rest") + ": ").append(PlanFormat.rest(e))
                        .append("  |  " + I18n.t("Load") + ": ").append(PlanFormat.load(e)).append('\n');
                sb.append("    " + I18n.t("Primary muscles") + ": ").append(PlanFormat.primaryMuscles(e));
                if (!"–".equals(PlanFormat.secondaryMuscles(e))) sb.append("  |  " + I18n.t("secondary") + ": ").append(PlanFormat.secondaryMuscles(e));
                sb.append('\n');
                if (e.notes() != null) sb.append("    " + I18n.t("Remarks") + ": ").append(e.notes()).append('\n');
            }
            sb.append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }
}
