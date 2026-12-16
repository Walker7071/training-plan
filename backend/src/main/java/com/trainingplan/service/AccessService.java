package com.trainingplan.service;

import com.trainingplan.domain.InvitationStatus;
import com.trainingplan.infra.AuditService;
import com.trainingplan.repo.TrainerClientRepository;
import com.trainingplan.security.AuthUser;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Centralne reguły: kto może widzieć dane danego użytkownika (on sam lub jego aktywny trener). Dostęp trenera jest rejestrowany. */
@Service
@RequiredArgsConstructor
public class AccessService {
    private final TrainerClientRepository relations;
    private final AuditService audit;

    public boolean canAccessUser(AuthUser me, Long targetUserId) {
        return me.id().equals(targetUserId)
                || relations.existsByTrainerIdAndClientIdAndStatus(me.id(), targetUserId, InvitationStatus.ACTIVE);
    }

    public void requireAccessToUser(AuthUser me, Long targetUserId) {
        if (!canAccessUser(me, targetUserId)) throw ApiException.notFound("Zasób");
        audit.recordAccess(me.id(), targetUserId, AuditService.currentRequest());
    }

    public void requireActiveClient(AuthUser trainer, Long clientId) {
        if (!relations.existsByTrainerIdAndClientIdAndStatus(trainer.id(), clientId, InvitationStatus.ACTIVE)) {
            throw ApiException.notFound("Podopieczny");
        }
        audit.recordAccess(trainer.id(), clientId, AuditService.currentRequest());
    }
}
