package com.trainingplan.service;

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

/** Prawa osoby, której dane dotyczą (RODO): dostęp do danych (art. 15/20), usunięcie (art. 17) i wgląd w dziennik dostępu. */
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

    /** Pełny eksport danych użytkownika w formacie JSON (nadającym się do przeniesienia). */
    @Transactional(readOnly = true)
    public Map<String, Object> exportData(AuthUser me) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("Użytkownik"));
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
     * Trwale usuwa konto razem z planami, treningami, pomiarami i relacjami (kaskada w bazie).
     * Ćwiczenia dodane przez użytkownika pozostają w katalogu jako anonimowe (autor = null).
     */
    @Transactional
    public void deleteAccount(AuthUser me, String password) {
        User u = users.findById(me.id()).orElseThrow(() -> ApiException.notFound("Użytkownik"));
        if (!encoder.matches(password, u.getPasswordHash())) throw ApiException.badRequest("Nieprawidłowe hasło");
        if (u.getRole() == Role.ADMIN && users.countByRole(Role.ADMIN) <= 1) {
            throw ApiException.conflict("Nie można usunąć jedynego administratora");
        }
        users.delete(u);
        users.flush();
        org.slf4j.LoggerFactory.getLogger(AccountService.class).info("Usunięto konto użytkownika id={}", me.id());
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
