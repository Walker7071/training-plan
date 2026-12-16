package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.config.CacheConfig;
import com.trainingplan.domain.*;
import com.trainingplan.infra.storage.StorageService;
import com.trainingplan.dto.ExerciseDtos.*;
import com.trainingplan.repo.ExerciseRepository;
import com.trainingplan.repo.MuscleRepository;
import com.trainingplan.repo.UserRepository;
import com.trainingplan.security.AuthUser;
import com.trainingplan.web.ApiException;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class ExerciseService {
    private final ExerciseRepository repo;
    private final MuscleRepository muscleRepo;
    private final UserRepository users;
    private final ExerciseMapper mapper;
    private final StorageService storage;
    private final CacheManager cacheManager;

    public record Filter(String q, String muscle, Equipment equipment, Difficulty difficulty,
                         ExerciseCategory category, boolean mine, ApprovalStatus status) {}

    @Cacheable(CacheConfig.MUSCLES)
    @Transactional(readOnly = true)
    public List<MuscleDto> muscles() {
        return muscleRepo.findAllByOrderBySortOrderAsc().stream().map(mapper::toDto).toList();
    }

    /**
     * Short (5 min) cache of search results, separate for every user and language (they also see their own unapproved exercises).
     * Every change to the catalog (add, edit, moderation, delete, photo) clears the whole cache.
     */
    @Transactional(readOnly = true)
    @SuppressWarnings("unchecked")
    public Page<ExerciseDto> search(Filter f, AuthUser me, Pageable pageable) {
        Cache cache = cacheManager.getCache(CacheConfig.EXERCISE_PAGES);
        String key = I18n.lang() + "|" + me.id() + "|" + f + "|" + pageable.getPageNumber() + "|" + pageable.getPageSize() + "|" + pageable.getSort();
        if (cache != null) {
            Page<ExerciseDto> hit = cache.get(key, Page.class);
            if (hit != null) return hit;
        }
        Page<ExerciseDto> result = repo.findAll(spec(f, me), pageable).map(mapper::toDto);
        if (cache != null) cache.put(key, result);
        return result;
    }

    private void evictCatalog() {
        Cache cache = cacheManager.getCache(CacheConfig.EXERCISE_PAGES);
        if (cache != null) cache.clear();
    }

    /** Exercise photo – adds or replaces it (admin or the author of an unapproved exercise). */
    public ExerciseDto setImage(Long id, byte[] data, String contentType, AuthUser me) {
        Exercise e = load(id);
        if (!me.isAdmin()) requireEditableByOwner(e, me);
        String ext = switch (contentType == null ? "" : contentType) {
            case "image/jpeg" -> "jpg";
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            default -> throw ApiException.badRequest(I18n.t("Allowed image formats: JPEG, PNG, WebP"));
        };
        if (data.length == 0 || data.length > 3 * 1024 * 1024) throw ApiException.badRequest(I18n.t("The image must be at most 3 MB"));
        if (!ImageSniffer.matches(data, ext)) throw ApiException.badRequest(I18n.t("The file content is not a valid image"));
        String old = e.getImageKey();
        String key = "exercises/" + id + "/" + java.util.UUID.randomUUID() + "." + ext;
        storage.put(key, data, contentType);
        e.setImageKey(key);
        if (old != null) safeDelete(old);
        evictCatalog();
        return mapper.toDto(e);
    }

    public ExerciseDto removeImage(Long id, AuthUser me) {
        Exercise e = load(id);
        if (!me.isAdmin()) requireEditableByOwner(e, me);
        if (e.getImageKey() != null) {
            safeDelete(e.getImageKey());
            e.setImageKey(null);
            evictCatalog();
        }
        return mapper.toDto(e);
    }

    private void safeDelete(String key) {
        try {
            storage.delete(key);
        } catch (Exception ex) {
            org.slf4j.LoggerFactory.getLogger(ExerciseService.class).warn("Could not delete file {}: {}", key, ex.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public ExerciseDto get(Long id, AuthUser me) {
        Exercise e = load(id);
        if (!visibleTo(e, me)) throw ApiException.notFound("Exercise");
        return mapper.toDto(e);
    }

    public ExerciseDto create(ExerciseRequest req, AuthUser me) {
        Exercise e = new Exercise();
        apply(e, req);
        e.setCreatedBy(users.getReferenceById(me.id()));
        e.setStatus(me.isAdmin() ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING);
        evictCatalog();
        return mapper.toDto(repo.save(e));
    }

    public ExerciseDto update(Long id, ExerciseRequest req, AuthUser me) {
        Exercise e = load(id);
        if (!me.isAdmin()) {
            requireEditableByOwner(e, me);
            e.setStatus(ApprovalStatus.PENDING); // goes back to moderation after an edit
            e.setRejectionReason(null);
        }
        apply(e, req);
        evictCatalog();
        return mapper.toDto(e);
    }

    public void delete(Long id, AuthUser me) {
        Exercise e = load(id);
        if (!me.isAdmin()) requireEditableByOwner(e, me);
        repo.delete(e);
        evictCatalog();
        repo.flush(); // forces the integrity error here if the exercise is used in plans
    }

    @Transactional(readOnly = true)
    public Page<ExerciseDto> pending(Pageable pageable) {
        return repo.findByStatus(ApprovalStatus.PENDING, pageable).map(mapper::toDto);
    }

    public ExerciseDto approve(Long id) {
        Exercise e = load(id);
        e.setStatus(ApprovalStatus.APPROVED);
        e.setRejectionReason(null);
        evictCatalog();
        return mapper.toDto(e);
    }

    public ExerciseDto reject(Long id, String reason) {
        Exercise e = load(id);
        e.setStatus(ApprovalStatus.REJECTED);
        e.setRejectionReason(reason == null || reason.isBlank() ? "Rejected by an administrator" : reason.trim());
        evictCatalog();
        return mapper.toDto(e);
    }

    /** An exercise can go into a plan if it is approved or belongs to the user. */
    public static boolean visibleTo(Exercise e, AuthUser me) {
        if (e.getStatus() == ApprovalStatus.APPROVED || me.isAdmin()) return true;
        return e.getCreatedBy() != null && e.getCreatedBy().getId().equals(me.id());
    }

    private Exercise load(Long id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound("Exercise"));
    }

    private void requireEditableByOwner(Exercise e, AuthUser me) {
        boolean owner = e.getCreatedBy() != null && e.getCreatedBy().getId().equals(me.id());
        if (!owner || e.getStatus() == ApprovalStatus.APPROVED) {
            throw ApiException.forbidden(I18n.t("You can only edit your own, unapproved exercises"));
        }
    }

    private void apply(Exercise e, ExerciseRequest req) {
        Map<String, MuscleRole> wanted = new LinkedHashMap<>();
        for (MuscleAssignment a : req.muscles()) {
            if (wanted.put(a.muscleCode(), a.role()) != null) {
                throw ApiException.badRequest(I18n.t("Muscle selected twice: %s", a.muscleCode()));
            }
        }
        if (!wanted.containsValue(MuscleRole.PRIMARY)) {
            throw ApiException.badRequest(I18n.t("At least one primary muscle is required"));
        }
        Map<String, Muscle> found = muscleRepo.findByCodeIn(wanted.keySet()).stream()
                .collect(Collectors.toMap(Muscle::getCode, Function.identity()));
        for (String code : wanted.keySet()) {
            if (!found.containsKey(code)) throw ApiException.badRequest(I18n.t("Unknown muscle: %s", code));
        }

        e.setName(req.name().trim());
        e.setDescription(blankToNull(req.description()));
        e.setInstructions(blankToNull(req.instructions()));
        e.setNamePl(blankToNull(req.namePl()));
        e.setDescriptionPl(blankToNull(req.descriptionPl()));
        e.setInstructionsPl(blankToNull(req.instructionsPl()));
        e.setVideoUrl(blankToNull(req.videoUrl()));
        e.setEquipment(req.equipment());
        e.setDifficulty(req.difficulty());
        e.setCategory(req.category());

        // in-place collection sync (unique index on exercise_id+muscle_id)
        e.getMuscles().removeIf(em -> !wanted.containsKey(em.getMuscle().getCode()));
        Set<String> existing = new HashSet<>();
        for (ExerciseMuscle em : e.getMuscles()) {
            em.setRole(wanted.get(em.getMuscle().getCode()));
            existing.add(em.getMuscle().getCode());
        }
        wanted.forEach((code, role) -> {
            if (!existing.contains(code)) e.getMuscles().add(new ExerciseMuscle(e, found.get(code), role));
        });
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private Specification<Exercise> spec(Filter f, AuthUser me) {
        return (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            Predicate mine = cb.equal(root.get("createdBy").get("id"), me.id());
            if (f.mine()) {
                ps.add(mine);
            } else if (!me.isAdmin()) {
                ps.add(cb.or(cb.equal(root.get("status"), ApprovalStatus.APPROVED), mine));
            }
            if (f.status() != null && me.isAdmin()) ps.add(cb.equal(root.get("status"), f.status()));
            if (f.q() != null && !f.q().isBlank()) {
                String like = "%" + f.q().trim().toLowerCase().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                ps.add(cb.or(
                        cb.like(cb.lower(root.get("name")), like, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.<String>get("namePl"), "")), like, '\\')));
            }
            if (f.equipment() != null) ps.add(cb.equal(root.get("equipment"), f.equipment()));
            if (f.difficulty() != null) ps.add(cb.equal(root.get("difficulty"), f.difficulty()));
            if (f.category() != null) ps.add(cb.equal(root.get("category"), f.category()));
            if (f.muscle() != null && !f.muscle().isBlank()) {
                Subquery<Long> sub = query.subquery(Long.class);
                Root<ExerciseMuscle> em = sub.from(ExerciseMuscle.class);
                sub.select(em.get("id")).where(
                        cb.equal(em.get("exercise"), root),
                        cb.equal(em.get("muscle").get("code"), f.muscle()));
                ps.add(cb.exists(sub));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
    }
}
