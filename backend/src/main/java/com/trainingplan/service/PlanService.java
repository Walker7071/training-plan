package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.domain.*;
import com.trainingplan.dto.PlanDtos.*;
import com.trainingplan.repo.ExerciseRepository;
import com.trainingplan.repo.PlanRepository;
import com.trainingplan.repo.UserRepository;
import com.trainingplan.security.AuthUser;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class PlanService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int MAX_DAYS = 14;

    private final PlanRepository plans;
    private final ExerciseRepository exercises;
    private final UserRepository users;
    private final AccessService access;
    private final PlanMapper mapper;
    private final TemplateService templates;

    // ---------- reading ----------

    @Transactional(readOnly = true)
    public List<PlanSummaryDto> listFor(Long ownerId) {
        return plans.findByOwnerIdOrderByUpdatedAtDesc(ownerId).stream().map(mapper::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public PlanDto get(Long id, AuthUser me) {
        return mapper.toDto(loadAccessible(id, me), true);
    }

    @Transactional(readOnly = true)
    public TrainingPlan loadAccessible(Long id, AuthUser me) {
        TrainingPlan p = plans.findById(id).orElseThrow(() -> ApiException.notFound("Plan"));
        access.requireAccessToUser(me, p.getOwner().getId());
        return p;
    }

    // ---------- plan ----------

    public PlanDto create(PlanRequest req, AuthUser me) {
        TrainingPlan p = newPlan(req, users.getReferenceById(me.id()), null);
        return mapper.toDto(plans.save(p), true);
    }

    public PlanDto createForClient(Long clientId, PlanRequest req, AuthUser trainer) {
        access.requireActiveClient(trainer, clientId);
        TrainingPlan p = newPlan(req, users.getReferenceById(clientId), users.getReferenceById(trainer.id()));
        return mapper.toDto(plans.save(p), true);
    }

    public PlanDto fromTemplate(String key, AuthUser me) {
        TrainingPlan p = templates.build(key, users.getReferenceById(me.id()));
        return mapper.toDto(plans.save(p), true);
    }

    public PlanDto update(Long id, PlanRequest req, AuthUser me) {
        TrainingPlan p = loadAccessible(id, me);
        p.setName(req.name().trim());
        p.setDescription(blankToNull(req.description()));
        p.touch();
        return mapper.toDto(p, true);
    }

    public void delete(Long id, AuthUser me) {
        plans.delete(loadAccessible(id, me));
    }

    public PlanDto duplicate(Long id, AuthUser me) {
        TrainingPlan src = loadAccessible(id, me);
        return mapper.toDto(plans.save(copy(src, users.getReferenceById(me.id()), src.getName() + I18n.t(" (copy)"))), true);
    }

    // ---------- days ----------

    public PlanDto addDay(Long planId, DayRequest req, AuthUser me) {
        TrainingPlan p = loadAccessible(planId, me);
        if (p.getDays().size() >= MAX_DAYS) throw ApiException.badRequest(I18n.t("A plan can have at most %s days", MAX_DAYS));
        TrainingDay d = new TrainingDay();
        d.setName(req.name().trim());
        d.setNotes(blankToNull(req.notes()));
        d.setPosition(p.getDays().size());
        p.addDay(d);
        if (req.exercises() != null) applyExercises(d, req.exercises(), me);
        p.touch();
        plans.flush();
        return mapper.toDto(p, true);
    }

    public PlanDto updateDay(Long planId, Long dayId, DayRequest req, AuthUser me) {
        TrainingPlan p = loadAccessible(planId, me);
        TrainingDay d = findDay(p, dayId);
        d.setName(req.name().trim());
        d.setNotes(blankToNull(req.notes()));
        if (req.exercises() != null) applyExercises(d, req.exercises(), me);
        p.touch();
        plans.flush();
        return mapper.toDto(p, true);
    }

    public PlanDto deleteDay(Long planId, Long dayId, AuthUser me) {
        TrainingPlan p = loadAccessible(planId, me);
        p.getDays().remove(findDay(p, dayId));
        renumber(p.getDays());
        p.touch();
        plans.flush();
        return mapper.toDto(p, true);
    }

    public PlanDto reorderDays(Long planId, ReorderRequest req, AuthUser me) {
        TrainingPlan p = loadAccessible(planId, me);
        Map<Long, TrainingDay> byId = p.getDays().stream().collect(Collectors.toMap(TrainingDay::getId, Function.identity()));
        if (req.dayIds().size() != byId.size() || !byId.keySet().containsAll(req.dayIds())) {
            throw ApiException.badRequest(I18n.t("The day list must contain all days of the plan"));
        }
        for (int i = 0; i < req.dayIds().size(); i++) byId.get(req.dayIds().get(i)).setPosition(i);
        p.touch();
        return mapper.toDto(p, true);
    }

    public PlanDto duplicateDay(Long planId, Long dayId, AuthUser me) {
        TrainingPlan p = loadAccessible(planId, me);
        if (p.getDays().size() >= MAX_DAYS) throw ApiException.badRequest(I18n.t("A plan can have at most %s days", MAX_DAYS));
        TrainingDay copy = copyDay(findDay(p, dayId));
        copy.setName(copy.getName() + I18n.t(" (copy)"));
        copy.setPosition(p.getDays().size());
        p.addDay(copy);
        p.touch();
        plans.flush();
        return mapper.toDto(p, true);
    }

    // ---------- sharing ----------

    public PlanDto share(Long id, AuthUser me) {
        TrainingPlan p = loadAccessible(id, me);
        if (p.getShareToken() == null) {
            byte[] b = new byte[18];
            RANDOM.nextBytes(b);
            p.setShareToken(Base64.getUrlEncoder().withoutPadding().encodeToString(b));
        }
        return mapper.toDto(p, true);
    }

    public PlanDto unshare(Long id, AuthUser me) {
        TrainingPlan p = loadAccessible(id, me);
        p.setShareToken(null);
        return mapper.toDto(p, true);
    }

    @Transactional(readOnly = true)
    public PlanDto getPublic(String token) {
        return mapper.toDto(plans.findByShareToken(token).orElseThrow(() -> ApiException.notFound("Plan")), false);
    }

    public PlanDto clonePublic(String token, AuthUser me) {
        TrainingPlan src = plans.findByShareToken(token).orElseThrow(() -> ApiException.notFound("Plan"));
        return mapper.toDto(plans.save(copy(src, users.getReferenceById(me.id()), src.getName() + I18n.t(" (copy)"))), true);
    }

    // ---------- helpers ----------

    private TrainingPlan newPlan(PlanRequest req, User owner, User createdBy) {
        TrainingPlan p = new TrainingPlan();
        p.setName(req.name().trim());
        p.setDescription(blankToNull(req.description()));
        p.setOwner(owner);
        p.setCreatedBy(createdBy);
        return p;
    }

    private TrainingDay findDay(TrainingPlan p, Long dayId) {
        return p.getDays().stream().filter(d -> d.getId().equals(dayId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Day"));
    }

    private void renumber(List<TrainingDay> days) {
        for (int i = 0; i < days.size(); i++) days.get(i).setPosition(i);
    }

    private void applyExercises(TrainingDay day, List<DayExerciseRequest> reqs, AuthUser me) {
        Set<Long> ids = reqs.stream().map(DayExerciseRequest::exerciseId).collect(Collectors.toSet());
        Map<Long, Exercise> found = exercises.findAllById(ids).stream().collect(Collectors.toMap(Exercise::getId, Function.identity()));
        for (Long id : ids) {
            Exercise e = found.get(id);
            if (e == null || !ExerciseService.visibleTo(e, me)) throw ApiException.badRequest(I18n.t("Unknown exercise: %s", id));
        }
        day.getExercises().clear();
        int pos = 0;
        for (DayExerciseRequest r : reqs) {
            if (r.repsMin() > r.repsMax()) throw ApiException.badRequest(I18n.t("The minimum number of reps cannot exceed the maximum"));
            DayExercise de = new DayExercise();
            de.setExercise(found.get(r.exerciseId()));
            de.setPosition(pos++);
            de.setSets(r.sets());
            de.setRepsMin(r.repsMin());
            de.setRepsMax(r.repsMax());
            de.setRestSeconds(r.restSeconds());
            de.setTargetWeight(r.targetWeight());
            de.setTargetRpe(r.targetRpe());
            de.setSupersetGroup(r.supersetGroup());
            de.setNotes(blankToNull(r.notes()));
            day.addExercise(de);
        }
    }

    private TrainingPlan copy(TrainingPlan src, User owner, String name) {
        TrainingPlan p = new TrainingPlan();
        p.setName(name.length() > 120 ? name.substring(0, 120) : name);
        p.setDescription(src.getDescription());
        p.setOwner(owner);
        for (TrainingDay d : src.getDays()) p.addDay(copyDay(d));
        return p;
    }

    private TrainingDay copyDay(TrainingDay src) {
        TrainingDay d = new TrainingDay();
        d.setName(src.getName());
        d.setNotes(src.getNotes());
        d.setPosition(src.getPosition());
        for (DayExercise s : src.getExercises()) {
            DayExercise de = new DayExercise();
            de.setExercise(s.getExercise());
            de.setPosition(s.getPosition());
            de.setSets(s.getSets());
            de.setRepsMin(s.getRepsMin());
            de.setRepsMax(s.getRepsMax());
            de.setRestSeconds(s.getRestSeconds());
            de.setTargetWeight(s.getTargetWeight());
            de.setTargetRpe(s.getTargetRpe());
            de.setSupersetGroup(s.getSupersetGroup());
            de.setNotes(s.getNotes());
            d.addExercise(de);
        }
        return d;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
