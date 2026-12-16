package com.trainingplan.service;

import com.trainingplan.domain.*;
import com.trainingplan.dto.StatsDtos.*;
import com.trainingplan.repo.WorkoutSessionRepository;
import com.trainingplan.repo.WorkoutSetRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StatsService {
    private static final ZoneId ZONE = ZoneId.of("Europe/Warsaw");
    private static final int WEEKS_SHOWN = 8;
    private static final int STREAK_LOOKBACK_WEEKS = 52;

    private final WorkoutSessionRepository sessions;
    private final WorkoutSetRepository sets;

    /** Estimated 1RM using the Epley formula. */
    public static double estimateOneRm(double weight, int reps) {
        return reps <= 1 ? weight : weight * (1 + reps / 30.0);
    }

    public OverviewDto overview(Long userId) {
        LocalDate today = LocalDate.now(ZONE);
        LocalDate thisMonday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        Instant lookback = thisMonday.minusWeeks(STREAK_LOOKBACK_WEEKS).atStartOfDay(ZONE).toInstant();

        List<WorkoutSession> recent = sessions.findSince(userId, lookback).stream()
                .filter(s -> s.getFinishedAt() != null).toList();

        Map<LocalDate, Integer> workoutsPerWeek = new HashMap<>();
        for (WorkoutSession s : recent) workoutsPerWeek.merge(weekStart(s.getStartedAt()), 1, Integer::sum);

        List<WorkoutSet> completed = sets.findCompletedSince(userId, lookback);
        Map<LocalDate, Double> volumePerWeek = new HashMap<>();
        for (WorkoutSet ws : completed) {
            if (ws.getWeight() == null || ws.getReps() == null) continue;
            volumePerWeek.merge(weekStart(ws.getSession().getStartedAt()), ws.getWeight().doubleValue() * ws.getReps(), Double::sum);
        }

        List<WeeklyPoint> weekly = new ArrayList<>();
        for (int i = WEEKS_SHOWN - 1; i >= 0; i--) {
            LocalDate w = thisMonday.minusWeeks(i);
            weekly.add(new WeeklyPoint(w.toString(), workoutsPerWeek.getOrDefault(w, 0), round(volumePerWeek.getOrDefault(w, 0.0))));
        }

        Instant since30 = Instant.now().minus(30, ChronoUnit.DAYS);
        double volume30 = 0;
        Map<String, Double> muscleVolume = new TreeMap<>();
        for (WorkoutSet ws : completed) {
            if (ws.getSession().getStartedAt().isBefore(since30)) continue;
            if (ws.getWeight() != null && ws.getReps() != null) volume30 += ws.getWeight().doubleValue() * ws.getReps();
            for (ExerciseMuscle em : ws.getExercise().getMuscles()) {
                muscleVolume.merge(em.getMuscle().getCode(),
                        em.getRole() == MuscleRole.PRIMARY ? 1.0 : VolumeService.SECONDARY_WEIGHT, Double::sum);
            }
        }

        int streak = 0;
        LocalDate cursor = workoutsPerWeek.containsKey(thisMonday) ? thisMonday : thisMonday.minusWeeks(1);
        while (workoutsPerWeek.containsKey(cursor)) {
            streak++;
            cursor = cursor.minusWeeks(1);
        }

        return new OverviewDto(workoutsPerWeek.getOrDefault(thisMonday, 0),
                (int) sessions.countByUserIdAndFinishedAtNotNull(userId), round(volume30), streak, weekly,
                muscleVolume, records(userId, 6));
    }

    public List<ExercisePoint> exerciseProgress(Long userId, Long exerciseId) {
        Map<LocalDate, List<WorkoutSet>> byDay = new TreeMap<>();
        for (WorkoutSet ws : sets.findCompletedForExercise(userId, exerciseId)) {
            if (ws.getWeight() == null || ws.getReps() == null) continue;
            byDay.computeIfAbsent(ws.getSession().getStartedAt().atZone(ZONE).toLocalDate(), k -> new ArrayList<>()).add(ws);
        }
        List<ExercisePoint> out = new ArrayList<>();
        byDay.forEach((date, list) -> {
            double max = list.stream().mapToDouble(x -> x.getWeight().doubleValue()).max().orElse(0);
            double e1rm = list.stream().mapToDouble(x -> estimateOneRm(x.getWeight().doubleValue(), x.getReps())).max().orElse(0);
            double vol = list.stream().mapToDouble(x -> x.getWeight().doubleValue() * x.getReps()).sum();
            out.add(new ExercisePoint(date.toString(), round(max), round(e1rm), round(vol), list.size()));
        });
        return out;
    }

    /** Best result (estimated 1RM) for each exercise, most recent first. */
    public List<RecordDto> records(Long userId, int limit) {
        record Best(Exercise ex, double max, double e1rm, Instant when) {}
        Map<Long, Best> best = new HashMap<>();
        for (WorkoutSet ws : sets.findAllCompletedWithLoad(userId)) {
            double w = ws.getWeight().doubleValue();
            if (w <= 0) continue;
            double e = estimateOneRm(w, ws.getReps());
            Best cur = best.get(ws.getExercise().getId());
            Instant when = ws.getSession().getStartedAt();
            if (cur == null) {
                best.put(ws.getExercise().getId(), new Best(ws.getExercise(), w, e, when));
            } else {
                double max = Math.max(cur.max(), w);
                if (e > cur.e1rm()) best.put(cur.ex().getId(), new Best(cur.ex(), max, e, when));
                else if (max > cur.max()) best.put(cur.ex().getId(), new Best(cur.ex(), max, cur.e1rm(), cur.when()));
            }
        }
        return best.values().stream()
                .sorted(Comparator.comparing(Best::when).reversed())
                .limit(limit)
                .map(b -> new RecordDto(b.ex().getId(), b.ex().displayName(), round(b.max()), round(b.e1rm()),
                        b.when().atZone(ZONE).toLocalDate().toString()))
                .toList();
    }

    private static LocalDate weekStart(Instant t) {
        return t.atZone(ZONE).toLocalDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private static double round(double v) {
        return Math.round(v * 10.0) / 10.0;
    }
}
