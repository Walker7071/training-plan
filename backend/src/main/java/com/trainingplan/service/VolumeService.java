package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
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
 * Training-volume analysis of a plan per muscle (the basis of the body "heat map")
 * and simple rules for detecting imbalances.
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
            out.add(new Insight("info", I18n.t("The plan is empty – add exercises to see the analysis.")));
            return out;
        }
        Map<String, String> names = muscles.findAll().stream()
                .collect(Collectors.toMap(m -> m.getCode(), m -> I18n.pick(m.getNameEn(), m.getNamePl())));
        double push = sum(total, PUSH), pull = sum(total, PULL), lower = sum(total, LOWER);
        double upper = push + pull;

        if (push > 0 && pull < push * 0.7) {
            out.add(new Insight("warning", I18n.t("Much more pushing than pulling (%.0f vs %.0f sets). Add back or rear-delt exercises – it protects the shoulders.", push, pull)));
        } else if (pull > 0 && push < pull * 0.5) {
            out.add(new Insight("info", I18n.t("Pulling clearly dominates pushing (%.0f vs %.0f sets).", pull, push)));
        }
        if (upper > 0 && lower < upper * 0.4) {
            out.add(new Insight("warning", I18n.t("Little leg work compared with the upper body.")));
        }
        double quad = total.getOrDefault("quadriceps", 0.0), ham = total.getOrDefault("hamstrings", 0.0);
        if (quad > 0 && ham < quad * 0.5) {
            out.add(new Insight("info", I18n.t("Hamstrings get much less stimulus than quadriceps – consider Romanian deadlifts or leg curls.")));
        }
        List<String> missing = MAJOR.stream().filter(c -> total.getOrDefault(c, 0.0) == 0).map(c -> names.getOrDefault(c, c)).toList();
        if (!missing.isEmpty()) {
            out.add(new Insight("warning", I18n.t("No stimulus for: %s.", String.join(", ", missing))));
        }
        total.forEach((code, v) -> {
            if (v > 20) out.add(new Insight("warning", I18n.t("%s: %.0f sets per cycle is a lot – risk of overload.", names.getOrDefault(code, code), v)));
        });
        if (out.isEmpty()) out.add(new Insight("success", I18n.t("The plan looks balanced – no imbalances detected.")));
        return out;
    }

    private static double sum(Map<String, Double> total, Set<String> codes) {
        return codes.stream().mapToDouble(c -> total.getOrDefault(c, 0.0)).sum();
    }
}
