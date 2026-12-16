package com.trainingplan.web;

import com.trainingplan.dto.AdminDtos.*;
import com.trainingplan.dto.AuthDtos.UserDto;
import com.trainingplan.dto.ExerciseDtos.ExerciseDto;
import com.trainingplan.dto.ExerciseDtos.RejectRequest;
import com.trainingplan.security.AuthUser;
import com.trainingplan.service.AdminService;
import com.trainingplan.service.ExerciseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {
    private final AdminService admin;
    private final ExerciseService exercises;

    @GetMapping("/stats")
    public AdminStats stats() {
        return admin.stats();
    }

    @GetMapping("/users")
    public Page<UserDto> users(@RequestParam(required = false) String q,
                               @RequestParam(defaultValue = "0") int page,
                               @RequestParam(defaultValue = "20") int size) {
        return admin.users(q, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by("createdAt").descending()));
    }

    @PatchMapping("/users/{id}/role")
    public UserDto role(@PathVariable Long id, @Valid @RequestBody RoleRequest req, @AuthenticationPrincipal AuthUser me) {
        return admin.setRole(id, req.role(), me);
    }

    @PatchMapping("/users/{id}/enabled")
    public UserDto enabled(@PathVariable Long id, @RequestBody EnabledRequest req, @AuthenticationPrincipal AuthUser me) {
        return admin.setEnabled(id, req.enabled(), me);
    }

    @GetMapping("/exercises/pending")
    public Page<ExerciseDto> pending(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        return exercises.pending(PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by("createdAt").ascending()));
    }

    @PostMapping("/exercises/{id}/approve")
    public ExerciseDto approve(@PathVariable Long id) {
        return exercises.approve(id);
    }

    @PostMapping("/exercises/{id}/reject")
    public ExerciseDto reject(@PathVariable Long id, @Valid @RequestBody(required = false) RejectRequest req) {
        return exercises.reject(id, req == null ? null : req.reason());
    }
}
