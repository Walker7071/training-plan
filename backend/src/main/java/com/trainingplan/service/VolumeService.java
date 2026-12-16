package com.trainingplan.service;

import com.trainingplan.domain.MuscleRole;
import com.trainingplan.dto.ExerciseDtos.ExerciseMuscleDto;
import com.trainingplan.dto.PlanDtos.*;
import com.trainingplan.repo.MuscleRepository;
import com.trainingplan.security.AuthUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Analiza objętości treningowej planu na mięsień (podstawa „heatmapy” na sylwetce)
 * oraz proste reguły wykrywania dysproporcji.
 */
@Service
@RequiredArgsConstructor
public class VolumeService {
    public static final double SECONDARY_WEIGHT = 0.5;

    private static final Set<String> PUSH = Set.of("chest", "deltoid-anterior", "deltoid-lateral", "triceps");
    private static final Set<String> PULL = Set.of("lats", "rhomboids", "trapezius", "deltoid-posterior", "biceps");
    private static final Set<String> LOWER = Set.of("quadriceps", "hamstrings", "glutes", "calves", "adductors");
    private static final List<String> MAJOR = List.of("chest", "lats", "deltoid-anterior", "deltoid-lateral",
            "deltoid-posterior", "biceps", "triceps", "abs", "quadriceps", "hamstrings", "glutes", "calves");

    private final PlanService plans;
    private final PlanMapper mapper;
    private final MuscleRepository muscles;

    @Transactional(readOnly = true)
    public MuscleVolumeDto forPlan(Long planId, AuthUser me) {
        var plan = mapper.toDto(plans.loadAccessible(planId, me), false);
        Map<Long, Map<String, Double>> perDay = new LinkedHashMap<>();
        Map<String, Double> total = new TreeMap<>();
        for (DayDto day : plan.days()) {
            Map<String, Double> dv = new TreeMap<>();
            for (DayExerciseDto ex : day.exercises()) {
                for (ExerciseMuscleDto m : ex.muscles()) {
                    double w = m.role() == MuscleRole.PRIMARY ? 1.0 : SECONDARY_WEIGHT;
                    dv.merge(m.muscleCode(), ex.sets() * w, Double::sum);
                }
            }
            dv.forEach((k, v) -> total.merge(k, v, Double::sum));
            perDay.put(day.id(), dv);
        }
        return new MuscleVolumeDto(total, perDay, insights(total, plan.days().stream().mapToInt(d -> d.exercises().size()).sum()));
    }

    List<Insight> insights(Map<String, Double> total, int exerciseCount) {
        List<Insight> out = new ArrayList<>();
        if (exerciseCount == 0) {
            out.add(new Insight("info", "Plan jest pusty – dodaj ćwiczenia, aby zobaczyć analizę."));
            return out;
        }
        Map<String, String> names = muscles.findAll().stream()
                .collect(Collectors.toMap(m -> m.getCode(), m -> m.getNamePl()));
        double push = sum(total, PUSH), pull = sum(total, PULL), lower = sum(total, LOWER);
        double upper = push + pull;

        if (push > 0 && pull < push * 0.7) {
            out.add(new Insight("warning", String.format(Locale.ROOT,
                    "Dużo więcej pchania niż ciągnięcia (%.0f vs %.0f serii). Dodaj ćwiczenia na plecy lub tylne barki – to chroni barki.", push, pull)));
        } else if (pull > 0 && push < pull * 0.5) {
            out.add(new Insight("info", String.format(Locale.ROOT,
                    "Ciągnięcie wyraźnie dominuje nad pchaniem (%.0f vs %.0f serii).", pull, push)));
        }
        if (upper > 0 && lower < upper * 0.4) {
            out.add(new Insight("warning", "Mało pracy nad nogami względem górnej części ciała."));
        }
        double quad = total.getOrDefault("quadriceps", 0.0), ham = total.getOrDefault("hamstrings", 0.0);
        if (quad > 0 && ham < quad * 0.5) {
            out.add(new Insight("info", "Dwugłowe uda dostają znacznie mniej bodźca niż czworogłowe – rozważ rumuński martwy ciąg lub uginanie nóg."));
        }
        List<String> missing = MAJOR.stream().filter(c -> total.getOrDefault(c, 0.0) == 0).map(c -> names.getOrDefault(c, c)).toList();
        if (!missing.isEmpty()) {
            out.add(new Insight("warning", "Brak bodźca dla: " + String.join(", ", missing) + "."));
        }
        total.forEach((code, v) -> {
            if (v > 20) out.add(new Insight("warning", String.format(Locale.ROOT,
                    "%s: %.0f serii w cyklu to bardzo dużo – ryzyko przeciążenia.", names.getOrDefault(code, code), v)));
        });
        if (out.isEmpty()) out.add(new Insight("success", "Plan wygląda zbalansowanie – brak wykrytych dysproporcji."));
        return out;
    }

    private static double sum(Map<String, Double> total, Set<String> codes) {
        return codes.stream().mapToDouble(c -> total.getOrDefault(c, 0.0)).sum();
    }
}
