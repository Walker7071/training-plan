package com.trainingplan.service.export;

import com.trainingplan.dto.PlanDtos.DayDto;
import com.trainingplan.dto.PlanDtos.DayExerciseDto;
import com.trainingplan.dto.PlanDtos.PlanDto;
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
        sb.append("PLAN TRENINGOWY: ").append(plan.name()).append('\n');
        sb.append("=".repeat(Math.max(20, plan.name().length() + 17))).append('\n');
        if (plan.description() != null) sb.append(plan.description()).append('\n');
        sb.append("Właściciel: ").append(plan.ownerName());
        if (plan.createdByName() != null) sb.append("  |  Przygotował(a): ").append(plan.createdByName());
        sb.append("\n\n");

        for (DayDto day : plan.days()) {
            String header = "DZIEŃ " + (day.position() + 1) + ": " + day.name();
            sb.append(header).append('\n').append("-".repeat(header.length())).append('\n');
            if (day.notes() != null) sb.append("Notatki: ").append(day.notes()).append('\n');
            if (day.exercises().isEmpty()) sb.append("(brak ćwiczeń)\n");
            int n = 1;
            for (DayExerciseDto e : day.exercises()) {
                sb.append(String.format("%2d. %s%s%n", n++, e.exerciseName(), PlanFormat.superset(e)));
                sb.append("    Serie × powt.: ").append(PlanFormat.sets(e))
                        .append("  |  Przerwa: ").append(PlanFormat.rest(e))
                        .append("  |  Obciążenie: ").append(PlanFormat.load(e)).append('\n');
                sb.append("    Mięśnie główne: ").append(PlanFormat.primaryMuscles(e));
                if (!"–".equals(PlanFormat.secondaryMuscles(e))) sb.append("  |  pomocnicze: ").append(PlanFormat.secondaryMuscles(e));
                sb.append('\n');
                if (e.notes() != null) sb.append("    Uwagi: ").append(e.notes()).append('\n');
            }
            sb.append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }
}
