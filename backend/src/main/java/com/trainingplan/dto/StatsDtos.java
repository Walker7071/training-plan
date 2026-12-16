package com.trainingplan.dto;

import java.util.List;
import java.util.Map;

public final class StatsDtos {
    private StatsDtos() {}

    public record WeeklyPoint(String weekStart, int workouts, double volume) {}

    public record RecordDto(Long exerciseId, String exerciseName, double maxWeight, double estOneRm, String date) {}

    public record OverviewDto(int workoutsThisWeek, int workoutsTotal, double volumeLast30Days, int currentStreakWeeks,
                              List<WeeklyPoint> weekly, Map<String, Double> muscleVolume30d, List<RecordDto> records) {}

    public record ExercisePoint(String date, double maxWeight, double estOneRm, double volume, int sets) {}
}
