package com.trainingplan.dto;

import jakarta.validation.constraints.NotBlank;

import java.time.Instant;

public final class AccountDtos {
    private AccountDtos() {}

    public record DeleteAccountRequest(@NotBlank String password) {}

    public record LocaleRequest(@jakarta.validation.constraints.Pattern(regexp = "^(en|pl)$", message = "Unsupported language") String locale) {}

    public record AccessLogDto(Long id, Instant at, String actor, String action, String detail) {}
}
