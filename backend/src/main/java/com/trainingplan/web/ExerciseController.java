package com.trainingplan.web;

import com.trainingplan.domain.*;
import com.trainingplan.dto.ExerciseDtos.*;
import com.trainingplan.security.AuthUser;
import com.trainingplan.service.ExerciseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ExerciseController {
    private final ExerciseService service;

    @GetMapping("/muscles")
    public List<MuscleDto> muscles() {
        return service.muscles();
    }

    @GetMapping("/exercises")
    public Page<ExerciseDto> search(@RequestParam(required = false) String q,
                                    @RequestParam(required = false) String muscle,
                                    @RequestParam(required = false) Equipment equipment,
                                    @RequestParam(required = false) Difficulty difficulty,
                                    @RequestParam(required = false) ExerciseCategory category,
                                    @RequestParam(required = false) ApprovalStatus status,
                                    @RequestParam(defaultValue = "false") boolean mine,
                                    @RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "24") int size,
                                    @AuthenticationPrincipal AuthUser me) {
        var filter = new ExerciseService.Filter(q, muscle, equipment, difficulty, category, mine, status);
        return service.search(filter, me, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by("name").ascending()));
    }

    @GetMapping("/exercises/{id}")
    public ExerciseDto get(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return service.get(id, me);
    }

    @PostMapping("/exercises")
    @ResponseStatus(HttpStatus.CREATED)
    public ExerciseDto create(@Valid @RequestBody ExerciseRequest req, @AuthenticationPrincipal AuthUser me) {
        return service.create(req, me);
    }

    @PutMapping("/exercises/{id}")
    public ExerciseDto update(@PathVariable Long id, @Valid @RequestBody ExerciseRequest req, @AuthenticationPrincipal AuthUser me) {
        return service.update(id, req, me);
    }

    @PutMapping(value = "/exercises/{id}/image", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public ExerciseDto uploadImage(@PathVariable Long id, @RequestPart("file") org.springframework.web.multipart.MultipartFile file,
                                   @AuthenticationPrincipal AuthUser me) throws java.io.IOException {
        return service.setImage(id, file.getBytes(), file.getContentType(), me);
    }

    @DeleteMapping("/exercises/{id}/image")
    public ExerciseDto removeImage(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return service.removeImage(id, me);
    }

    @DeleteMapping("/exercises/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        service.delete(id, me);
    }
}
