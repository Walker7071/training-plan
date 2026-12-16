package com.trainingplan.security;

import com.trainingplan.domain.Role;

/** Principal wstawiany do SecurityContext na podstawie tokenu JWT. */
public record AuthUser(Long id, String email, Role role) {
    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
