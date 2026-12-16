package com.trainingplan.web;

import com.trainingplan.dto.PlanDtos.PlanDto;
import com.trainingplan.dto.PlanDtos.PlanRequest;
import com.trainingplan.dto.PlanDtos.PlanSummaryDto;
import com.trainingplan.dto.TrainerDtos.*;
import com.trainingplan.dto.WorkoutDtos.WorkoutSummaryDto;
import com.trainingplan.security.AuthUser;
import com.trainingplan.service.AccessService;
import com.trainingplan.service.PlanService;
import com.trainingplan.service.TrainerService;
import com.trainingplan.service.WorkoutService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Trainer panel (requires the TRAINER/ADMIN role – see SecurityConfig). */
@RestController
@RequiredArgsConstructor
public class TrainerController {
    private final TrainerService trainers;
    private final PlanService plans;
    private final WorkoutService workouts;
    private final AccessService access;

    @GetMapping("/api/trainer/clients")
    public List<RelationDto> clients(@AuthenticationPrincipal AuthUser me) {
        return trainers.clients(me);
    }

    @PostMapping("/api/trainer/clients/invite")
    @ResponseStatus(HttpStatus.CREATED)
    public RelationDto invite(@Valid @RequestBody InviteRequest req, @AuthenticationPrincipal AuthUser me) {
        return trainers.invite(me, req.email());
    }

    @GetMapping("/api/trainer/clients/{clientId}/plans")
    public List<PlanSummaryDto> clientPlans(@PathVariable Long clientId, @AuthenticationPrincipal AuthUser me) {
        access.requireActiveClient(me, clientId);
        return plans.listFor(clientId);
    }

    @PostMapping("/api/trainer/clients/{clientId}/plans")
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDto createForClient(@PathVariable Long clientId, @Valid @RequestBody PlanRequest req, @AuthenticationPrincipal AuthUser me) {
        return plans.createForClient(clientId, req, me);
    }

    @GetMapping("/api/trainer/clients/{clientId}/workouts")
    public Page<WorkoutSummaryDto> clientWorkouts(@PathVariable Long clientId, @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "20") int size, @AuthenticationPrincipal AuthUser me) {
        access.requireActiveClient(me, clientId);
        return workouts.list(clientId, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100)));
    }

    // the client's side – available to every signed-in user
    @GetMapping("/api/relations/invitations")
    public List<RelationDto> invitations(@AuthenticationPrincipal AuthUser me) {
        return trainers.pendingInvitations(me);
    }

    @GetMapping("/api/relations/trainers")
    public List<RelationDto> myTrainers(@AuthenticationPrincipal AuthUser me) {
        return trainers.myTrainers(me);
    }

    @PostMapping("/api/relations/{id}/respond")
    public RelationDto respond(@PathVariable Long id, @RequestBody RespondRequest req, @AuthenticationPrincipal AuthUser me) {
        return trainers.respond(id, req.accept(), me);
    }

    @DeleteMapping("/api/relations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        trainers.remove(id, me);
    }
}
