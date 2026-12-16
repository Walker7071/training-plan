package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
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
                .orElseThrow(() -> ApiException.notFound("User with this e-mail address"));
        if (client.getId().equals(trainer.id())) throw ApiException.badRequest(I18n.t("You cannot invite yourself"));
        billing.requireCapacity(trainer, relations.countByTrainerIdAndStatusIn(trainer.id(), EnumSet.of(InvitationStatus.ACTIVE, InvitationStatus.PENDING)));
        TrainerClient rel = relations.findByTrainerIdAndClientId(trainer.id(), client.getId()).orElse(null);
        if (rel != null) {
            if (rel.getStatus() != InvitationStatus.DECLINED) throw ApiException.conflict(I18n.t("An invitation already exists or the client is already assigned"));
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
        String l = client.getLocale();
        mail.send(client.getEmail(), I18n.tl(l, "Trainer invitation – Training Plan"),
                MailService.layout(l, I18n.tl(l, "You have a new invitation"),
                        I18n.tl(l, "%s invites you to work together. Once you accept, the trainer can create plans for you and see your workouts – access is logged and you can end the relationship at any time.",
                                org.springframework.web.util.HtmlUtils.htmlEscape(name)),
                        I18n.tl(l, "View invitation"), props.publicUrl() + "/my-trainer", I18n.tl(l, "If you do not know this person, decline the invitation.")));
        push.notifyUser(client.getId(), I18n.tl(l, "Trainer invitation"), I18n.tl(l, "%s invites you to work together", name), "/my-trainer");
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
        TrainerClient r = relations.findById(relationId).orElseThrow(() -> ApiException.notFound("Invitation"));
        if (!r.getClient().getId().equals(me.id()) || r.getStatus() != InvitationStatus.PENDING) {
            throw ApiException.notFound("Invitation");
        }
        r.setStatus(accept ? InvitationStatus.ACTIVE : InvitationStatus.DECLINED);
        String tl = r.getTrainer().getLocale();
        push.notifyUser(r.getTrainer().getId(), I18n.tl(tl, accept ? "Invitation accepted" : "Invitation declined"),
                I18n.tl(tl, accept ? "%s accepted your invitation" : "%s declined your invitation", me.email()), "/trainer/clients");
        return toDto(r, r.getTrainer());
    }

    /** Either side can end the relationship. */
    public void remove(Long relationId, AuthUser me) {
        TrainerClient r = relations.findById(relationId).orElseThrow(() -> ApiException.notFound("Relationship"));
        if (!r.getClient().getId().equals(me.id()) && !r.getTrainer().getId().equals(me.id())) {
            throw ApiException.notFound("Relationship");
        }
        relations.delete(r);
    }

    private static RelationDto toDto(TrainerClient r, User other) {
        return new RelationDto(r.getId(), other.getId(), other.getDisplayName(), other.getEmail(), r.getStatus(), r.getCreatedAt());
    }
}
