package com.trainingplan.dto;

import com.trainingplan.domain.InvitationStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;

public final class TrainerDtos {
    private TrainerDtos() {}

    /** „Druga strona” relacji: dla trenera to podopieczny, dla podopiecznego – trener. */
    public record RelationDto(Long id, Long userId, String name, String email, InvitationStatus status, Instant createdAt) {}

    public record InviteRequest(@NotBlank @Email String email) {}

    public record RespondRequest(boolean accept) {}
}
