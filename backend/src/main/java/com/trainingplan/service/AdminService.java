package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.domain.ApprovalStatus;
import com.trainingplan.domain.Role;
import com.trainingplan.domain.User;
import com.trainingplan.dto.AdminDtos.AdminStats;
import com.trainingplan.dto.AuthDtos.UserDto;
import com.trainingplan.repo.*;
import com.trainingplan.security.AuthUser;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class AdminService {
    private final UserRepository users;
    private final ExerciseRepository exercises;
    private final PlanRepository plans;
    private final WorkoutSessionRepository workouts;

    @Transactional(readOnly = true)
    public AdminStats stats() {
        long trainers = users.countByRole(Role.TRAINER);
        return new AdminStats(users.count(), trainers, exercises.count(), exercises.countByStatus(ApprovalStatus.PENDING),
                plans.count(), workouts.count());
    }

    @Transactional(readOnly = true)
    public Page<UserDto> users(String q, Pageable pageable) {
        String query = q == null || q.isBlank() ? null : q.trim();
        return users.search(query, pageable).map(AuthService::toDto);
    }

    public UserDto setRole(Long id, Role role, AuthUser me) {
        User u = load(id);
        if (u.getId().equals(me.id())) throw ApiException.badRequest(I18n.t("You cannot change your own role"));
        u.setRole(role);
        return AuthService.toDto(u);
    }

    public UserDto setEnabled(Long id, boolean enabled, AuthUser me) {
        User u = load(id);
        if (u.getId().equals(me.id())) throw ApiException.badRequest(I18n.t("You cannot block your own account"));
        u.setEnabled(enabled);
        return AuthService.toDto(u);
    }

    private User load(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
    }
}
