package com.trainingplan.security;

import com.trainingplan.domain.Role;

/** Principal placed in the SecurityContext based on the JWT. */
public record AuthUser(Long id, String email, Role role) {
    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
