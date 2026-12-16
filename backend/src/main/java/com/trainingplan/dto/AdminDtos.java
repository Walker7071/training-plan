package com.trainingplan.dto;

import com.trainingplan.domain.Role;
import jakarta.validation.constraints.NotNull;

public final class AdminDtos {
    private AdminDtos() {}

    public record AdminStats(long users, long trainers, long exercises, long pendingExercises, long plans, long workouts) {}

    public record RoleRequest(@NotNull Role role) {}

    public record EnabledRequest(boolean enabled) {}
}
