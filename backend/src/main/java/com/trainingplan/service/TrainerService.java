package com.trainingplan.service;

import com.trainingplan.domain.InvitationStatus;
import com.trainingplan.domain.TrainerClient;
import com.trainingplan.domain.User;
import com.trainingplan.config.AppProperties;
import com.trainingplan.dto.TrainerDtos.RelationDto;
import com.trainingplan.infra.MailService;
import com.trainingplan.infra.PushService;
import com.trainingplan.repo.TrainerClientRepository;
import com.trainingplan.repo.UserRepository;
import com.trainingplan.security.AuthUser;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class TrainerService {
    private final TrainerClientRepository relations;
    private final UserRepository users;
    private final MailService mail;
    private final PushService push;
    private final AppProperties props;
    private final BillingService billing;

    @Transactional(readOnly = true)
    public List<RelationDto> clients(AuthUser trainer) {
        return relations.findByTrainerIdAndStatusInOrderByCreatedAtDesc(trainer.id(),
                EnumSet.of(InvitationStatus.ACTIVE, InvitationStatus.PENDING)).stream()
                .map(r -> toDto(r, r.getClient())).toList();
    }

    public RelationDto invite(AuthUser trainer, String email) {
        User client = users.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> ApiException.notFound("Użytkownik o takim adresie e-mail"));
        if (client.getId().equals(trainer.id())) throw ApiException.badRequest("Nie możesz zaprosić samego siebie");
        billing.requireCapacity(trainer, relations.countByTrainerIdAndStatusIn(trainer.id(), EnumSet.of(InvitationStatus.ACTIVE, InvitationStatus.PENDING)));
        TrainerClient rel = relations.findByTrainerIdAndClientId(trainer.id(), client.getId()).orElse(null);
        if (rel != null) {
            if (rel.getStatus() != InvitationStatus.DECLINED) throw ApiException.conflict("Zaproszenie już istnieje lub podopieczny jest już przypisany");
            rel.setStatus(InvitationStatus.PENDING);
        } else {
            rel = new TrainerClient();
            rel.setTrainer(users.getReferenceById(trainer.id()));
            rel.setClient(client);
            relations.save(rel);
        }
        notifyInvitation(trainer.id(), client);
        return toDto(rel, client);
    }

    private void notifyInvitation(Long trainerId, User client) {
        User trainer = users.getReferenceById(trainerId);
        String name = trainer.getDisplayName();
        mail.send(client.getEmail(), "Zaproszenie od trenera – Training Plan",
                MailService.layout("Masz nowe zaproszenie",
                        org.springframework.web.util.HtmlUtils.htmlEscape(name) + " zaprasza Cię do współpracy. Po akceptacji trener będzie mógł tworzyć dla Ciebie plany i widzieć Twoje treningi – dostęp jest rejestrowany, a relację możesz zakończyć w każdej chwili.",
                        "Zobacz zaproszenie", props.publicUrl() + "/my-trainer", "Jeśli nie znasz tej osoby, odrzuć zaproszenie."));
        push.notifyUser(client.getId(), "Zaproszenie od trenera", name + " zaprasza Cię do współpracy", "/my-trainer");
    }

    @Transactional(readOnly = true)
    public List<RelationDto> pendingInvitations(AuthUser me) {
        return relations.findByClientIdAndStatusInOrderByCreatedAtDesc(me.id(), EnumSet.of(InvitationStatus.PENDING)).stream()
                .map(r -> toDto(r, r.getTrainer())).toList();
    }

    @Transactional(readOnly = true)
    public List<RelationDto> myTrainers(AuthUser me) {
        return relations.findByClientIdAndStatusInOrderByCreatedAtDesc(me.id(), EnumSet.of(InvitationStatus.ACTIVE)).stream()
                .map(r -> toDto(r, r.getTrainer())).toList();
    }

    public RelationDto respond(Long relationId, boolean accept, AuthUser me) {
        TrainerClient r = relations.findById(relationId).orElseThrow(() -> ApiException.notFound("Zaproszenie"));
        if (!r.getClient().getId().equals(me.id()) || r.getStatus() != InvitationStatus.PENDING) {
            throw ApiException.notFound("Zaproszenie");
        }
        r.setStatus(accept ? InvitationStatus.ACTIVE : InvitationStatus.DECLINED);
        push.notifyUser(r.getTrainer().getId(), accept ? "Zaproszenie przyjęte" : "Zaproszenie odrzucone",
                me.email() + (accept ? " przyjął(-ęła) Twoje zaproszenie" : " odrzucił(-a) Twoje zaproszenie"), "/trainer/clients");
        return toDto(r, r.getTrainer());
    }

    /** Relację może zakończyć każda ze stron. */
    public void remove(Long relationId, AuthUser me) {
        TrainerClient r = relations.findById(relationId).orElseThrow(() -> ApiException.notFound("Relacja"));
        if (!r.getClient().getId().equals(me.id()) && !r.getTrainer().getId().equals(me.id())) {
            throw ApiException.notFound("Relacja");
        }
        relations.delete(r);
    }

    private static RelationDto toDto(TrainerClient r, User other) {
        return new RelationDto(r.getId(), other.getId(), other.getDisplayName(), other.getEmail(), r.getStatus(), r.getCreatedAt());
    }
}
