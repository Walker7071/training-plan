package com.trainingplan.dto;

import com.trainingplan.domain.Role;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8, max = 72, message = "Password must be 8–72 characters") String password,
            @NotBlank @Size(max = 100) String displayName,
            boolean trainer,
            @AssertTrue(message = "You must accept the terms and the privacy policy") boolean acceptTerms) {}

    public record LoginRequest(@NotBlank String email, @NotBlank String password) {}

    public record RefreshRequest(@NotBlank String refreshToken) {}

    public record TokenRequest(@NotBlank String token) {}

    public record EmailRequest(@NotBlank @Email String email) {}

    public record ResetPasswordRequest(@NotBlank String token,
                                       @NotBlank @Size(min = 8, max = 72, message = "Password must be 8–72 characters") String password) {}

    public record ChangePasswordRequest(@NotBlank String currentPassword,
                                        @NotBlank @Size(min = 8, max = 72, message = "Password must be 8–72 characters") String newPassword) {}

    public record UserDto(Long id, String email, String displayName, Role role, boolean enabled, boolean emailVerified) {}

    public record AuthResponse(String accessToken, String refreshToken, UserDto user) {}
}
