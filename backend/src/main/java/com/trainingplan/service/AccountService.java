package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.config.AppProperties;
import com.trainingplan.domain.*;
import com.trainingplan.dto.AccountDtos.*;
import com.trainingplan.infra.AuditService;
import com.trainingplan.repo.*;
import com.trainingplan.security.AuthUser;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Data-subject rights (GDPR): access to data (art. 15/20), erasure (art. 17) and a view of the access log. */
@Service
@RequiredArgsConstructor
public class AccountService {
    private final UserRepository users;
    private final PlanRepository plans;
    private final PlanMapper planMapper;
    private final WorkoutService workouts;
    private final MeasurementRepository measurements;
    private final TrainerClientRepository relations;
    private final ExerciseRepository exercises;
    private final AuditRepository auditRepo;
    private final PasswordEncoder encoder;
    private final AuditService audit;
    private final AppProperties props;

    @Transactional
    public void setLocale(AuthUser me, String locale) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("User"));
        u.setLocale(com.trainingplan.i18n.I18n.normalize(locale));
    }

    /** Full export of a user's data as JSON (portable). */
    @Transactional(readOnly = true)
    public Map<String, Object> exportData(AuthUser me) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("User"));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("exportedAt", Instant.now());
        out.put("format", "training-plan-export/v1");
        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("id", u.getId());
        profile.put("email", u.getEmail());
        profile.put("displayName", u.getDisplayName());
        profile.put("role", u.getRole());
        profile.put("emailVerified", u.isEmailVerified());
        profile.put("createdAt", u.getCreatedAt());
        profile.put("privacyAcceptedAt", u.getPrivacyAcceptedAt());
        profile.put("privacyVersion", u.getPrivacyVersion());
        out.put("profile", profile);
        out.put("plans", plans.findByOwnerIdOrderByUpdatedAtDesc(u.getId()).stream().map(p -> planMapper.toDto(p, true)).toList());
        out.put("workouts", workouts.allFor(u.getId()));
        out.put("measurements", measurements.findByUserIdOrderByMeasuredOnDesc(u.getId()).stream().map(MeasurementService::toDto).toList());
        out.put("createdExercises", exercises.findByCreatedByIdOrderByNameAsc(u.getId()).stream()
                .map(e -> Map.of("id", e.getId(), "name", e.getName(), "status", e.getStatus())).toList());
        out.put("trainerRelations", relations.findByClientIdAndStatusInOrderByCreatedAtDesc(u.getId(), java.util.EnumSet.allOf(InvitationStatus.class)).stream()
                .map(r -> Map.of("trainer", r.getTrainer().getDisplayName(), "status", r.getStatus(), "since", r.getCreatedAt())).toList());
        out.put("accessLog", auditRepo.findBySubjectIdOrderByAtDesc(u.getId(), Pageable.ofSize(1000)).stream().map(AccountService::toDto).toList());
        audit.record(u.getId(), u.getId(), "DATA_EXPORT", null);
        return out;
    }

    /**
     * Permanently deletes the account together with plans, workouts, measurements and relationships (database cascade).
     * Exercises added by the user stay in the catalog as anonymous (author = null).
     */
    @Transactional
    public void deleteAccount(AuthUser me, String password) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("User"));
        if (!encoder.matches(password, u.getPasswordHash())) throw ApiException.badRequest(I18n.t("Incorrect password"));
        if (u.getRole() == Role.ADMIN && users.countByRole(Role.ADMIN) <= 1) {
            throw ApiException.conflict(I18n.t("The only administrator cannot be deleted"));
        }
        users.delete(u);
        users.flush();
        org.slf4j.LoggerFactory.getLogger(AccountService.class).info("Deleted user account id={}", me.id());
    }

    @Transactional(readOnly = true)
    public Page<AccessLogDto> accessLog(AuthUser me, Pageable pageable) {
        return auditRepo.findBySubjectIdOrderByAtDesc(me.id(), pageable).map(AccountService::toDto);
    }

    private static AccessLogDto toDto(AuditEntry e) {
        return new AccessLogDto(e.getId(), e.getAt(), e.getActor() == null ? null : e.getActor().getDisplayName(), e.getAction(), e.getDetail());
    }

    public List<String> consentInfo() {
        return List.of(props.privacyVersion());
    }
}
