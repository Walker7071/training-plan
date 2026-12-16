package com.trainingplan.web;

import com.trainingplan.dto.PlanDtos.*;
import com.trainingplan.security.AuthUser;
import com.trainingplan.service.ExportService;
import com.trainingplan.service.ExportService.ExportedFile;
import com.trainingplan.service.PlanService;
import com.trainingplan.service.TemplateService;
import com.trainingplan.service.VolumeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class PlanController {
    private final PlanService plans;
    private final TemplateService templates;
    private final VolumeService volume;
    private final ExportService export;

    @GetMapping("/plans")
    public List<PlanSummaryDto> list(@AuthenticationPrincipal AuthUser me) {
        return plans.listFor(me.id());
    }

    @GetMapping("/plans/{id}")
    public PlanDto get(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return plans.get(id, me);
    }

    @PostMapping("/plans")
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDto create(@Valid @RequestBody PlanRequest req, @AuthenticationPrincipal AuthUser me) {
        return plans.create(req, me);
    }

    @PutMapping("/plans/{id}")
    public PlanDto update(@PathVariable Long id, @Valid @RequestBody PlanRequest req, @AuthenticationPrincipal AuthUser me) {
        return plans.update(id, req, me);
    }

    @DeleteMapping("/plans/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        plans.delete(id, me);
    }

    @PostMapping("/plans/{id}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDto duplicate(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return plans.duplicate(id, me);
    }

    // dni
    @PostMapping("/plans/{id}/days")
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDto addDay(@PathVariable Long id, @Valid @RequestBody DayRequest req, @AuthenticationPrincipal AuthUser me) {
        return plans.addDay(id, req, me);
    }

    @PutMapping("/plans/{id}/days/{dayId}")
    public PlanDto updateDay(@PathVariable Long id, @PathVariable Long dayId, @Valid @RequestBody DayRequest req,
                             @AuthenticationPrincipal AuthUser me) {
        return plans.updateDay(id, dayId, req, me);
    }

    @DeleteMapping("/plans/{id}/days/{dayId}")
    public PlanDto deleteDay(@PathVariable Long id, @PathVariable Long dayId, @AuthenticationPrincipal AuthUser me) {
        return plans.deleteDay(id, dayId, me);
    }

    @PutMapping("/plans/{id}/days-order")
    public PlanDto reorder(@PathVariable Long id, @Valid @RequestBody ReorderRequest req, @AuthenticationPrincipal AuthUser me) {
        return plans.reorderDays(id, req, me);
    }

    @PostMapping("/plans/{id}/days/{dayId}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDto duplicateDay(@PathVariable Long id, @PathVariable Long dayId, @AuthenticationPrincipal AuthUser me) {
        return plans.duplicateDay(id, dayId, me);
    }

    // analiza, eksport, udostępnianie
    @GetMapping("/plans/{id}/muscle-volume")
    public MuscleVolumeDto muscleVolume(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return volume.forPlan(id, me);
    }

    @GetMapping("/plans/{id}/export")
    public java.util.concurrent.Callable<ResponseEntity<byte[]>> exportPlan(@PathVariable Long id, @RequestParam(defaultValue = "pdf") String format,
                                                                           @AuthenticationPrincipal AuthUser me) {
        return () -> file(export.export(id, format, me));
    }

    @PostMapping("/plans/{id}/share")
    public PlanDto share(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return plans.share(id, me);
    }

    @DeleteMapping("/plans/{id}/share")
    public PlanDto unshare(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return plans.unshare(id, me);
    }

    // szablony
    @GetMapping("/templates")
    public List<TemplateDto> templates() {
        return templates.list();
    }

    @PostMapping("/plans/from-template/{key}")
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDto fromTemplate(@PathVariable String key, @AuthenticationPrincipal AuthUser me) {
        return plans.fromTemplate(key, me);
    }

    // publiczne (bez logowania)
    @GetMapping("/public/plans/{token}")
    public PlanDto publicPlan(@PathVariable String token) {
        return plans.getPublic(token);
    }

    @GetMapping("/public/plans/{token}/export")
    public java.util.concurrent.Callable<ResponseEntity<byte[]>> exportPublic(@PathVariable String token, @RequestParam(defaultValue = "pdf") String format) {
        return () -> file(export.exportPublic(token, format));
    }

    @PostMapping("/plans/clone/{token}")
    @ResponseStatus(HttpStatus.CREATED)
    public PlanDto clonePublic(@PathVariable String token, @AuthenticationPrincipal AuthUser me) {
        return plans.clonePublic(token, me);
    }

    private static ResponseEntity<byte[]> file(ExportedFile f) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(f.fileName()).build().toString())
                .contentType(MediaType.parseMediaType(f.contentType()))
                .body(f.content());
    }
}
