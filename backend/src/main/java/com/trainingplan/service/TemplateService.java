package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.domain.*;
import com.trainingplan.dto.PlanDtos.TemplateDto;
import com.trainingplan.repo.ExerciseRepository;
import com.trainingplan.web.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Ready-made plan templates built from the seeded exercises (migrations V2/V6). Exercises are looked up by their English names. */
@Service
@RequiredArgsConstructor
public class TemplateService {
    private final ExerciseRepository exercises;

    private record Item(String exercise, int sets, int repsMin, int repsMax, int rest) {}

    private record Day(String name, List<Item> items) {}

    private record Template(String key, String name, String description, List<Day> days) {}

    private static Item i(String name, int sets, int min, int max, int rest) {
        return new Item(name, sets, min, max, rest);
    }

    private static final List<Template> TEMPLATES = List.of(
            new Template("ppl", "Push / Pull / Legs", "Classic 3-day split: push, pull, legs.", List.of(
                    new Day("Push", List.of(
                            i("Barbell bench press", 4, 6, 8, 150),
                            i("Incline dumbbell press", 3, 8, 12, 90),
                            i("Overhead press (OHP)", 3, 6, 10, 120),
                            i("Lateral raise", 3, 12, 15, 60),
                            i("Cable triceps pushdown", 3, 10, 15, 60))),
                    new Day("Pull", List.of(
                            i("Pull-up (overhand grip)", 4, 6, 10, 120),
                            i("Barbell row", 3, 8, 10, 120),
                            i("Seated cable row", 3, 10, 12, 90),
                            i("Face pull", 3, 12, 15, 60),
                            i("Barbell curl", 3, 8, 12, 60))),
                    new Day("Legs", List.of(
                            i("Barbell squat", 4, 5, 8, 180),
                            i("Romanian deadlift", 3, 8, 10, 120),
                            i("Leg press", 3, 10, 12, 90),
                            i("Lying leg curl", 3, 10, 15, 60),
                            i("Standing calf raise", 4, 12, 15, 60))))),
            new Template("fullbody", "Full Body 3×", "Full-body training three times a week, a good place to start.", List.of(
                    new Day("Full Body A", List.of(
                            i("Barbell squat", 3, 5, 8, 150),
                            i("Barbell bench press", 3, 6, 10, 120),
                            i("Barbell row", 3, 8, 10, 120),
                            i("Plank", 3, 1, 1, 60))),
                    new Day("Full Body B", List.of(
                            i("Deadlift", 3, 3, 5, 180),
                            i("Overhead press (OHP)", 3, 6, 10, 120),
                            i("Pull-up (overhand grip)", 3, 5, 10, 120),
                            i("Dumbbell lunge", 3, 10, 12, 90))),
                    new Day("Full Body C", List.of(
                            i("Goblet squat", 3, 10, 12, 90),
                            i("Dumbbell bench press", 3, 8, 12, 90),
                            i("One-arm dumbbell row", 3, 10, 12, 90),
                            i("Hip thrust", 3, 8, 12, 90),
                            i("Russian twist", 3, 15, 20, 45))))),
            new Template("upperlower", "Upper / Lower 4×", "Upper/lower split, four days a week.", List.of(
                    new Day("Upper A", List.of(
                            i("Barbell bench press", 4, 5, 8, 150),
                            i("Barbell row", 4, 6, 10, 120),
                            i("Dumbbell shoulder press", 3, 8, 12, 90),
                            i("Hammer curl", 3, 10, 12, 60),
                            i("Skull crusher", 3, 10, 12, 60))),
                    new Day("Lower A", List.of(
                            i("Barbell squat", 4, 5, 8, 180),
                            i("Romanian deadlift", 3, 8, 10, 120),
                            i("Leg extension", 3, 12, 15, 60),
                            i("Standing calf raise", 4, 12, 15, 60))),
                    new Day("Upper B", List.of(
                            i("Incline barbell press", 3, 6, 10, 120),
                            i("Chin-up (underhand grip)", 4, 6, 10, 120),
                            i("Dumbbell fly", 3, 10, 15, 60),
                            i("Reverse fly", 3, 12, 15, 60),
                            i("Cable triceps pushdown", 3, 10, 15, 60))),
                    new Day("Lower B", List.of(
                            i("Deadlift", 3, 3, 6, 180),
                            i("Bulgarian split squat", 3, 8, 10, 90),
                            i("Hip thrust", 3, 8, 12, 90),
                            i("Lying leg curl", 3, 10, 15, 60),
                            i("Hanging leg raise", 3, 8, 15, 60)))))
    );

    public List<TemplateDto> list() {
        return TEMPLATES.stream().map(t -> new TemplateDto(t.key(), I18n.t(t.name()), I18n.t(t.description()), t.days().size())).toList();
    }

    @Transactional(readOnly = true)
    public TrainingPlan build(String key, User owner) {
        Template t = TEMPLATES.stream().filter(x -> x.key().equals(key)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Template"));
        Set<String> names = t.days().stream().flatMap(d -> d.items().stream()).map(Item::exercise).collect(Collectors.toSet());
        Map<String, Exercise> byName = exercises.findByNameIn(names).stream()
                .filter(e -> e.getStatus() == ApprovalStatus.APPROVED)
                .collect(Collectors.toMap(Exercise::getName, Function.identity(), (a, b) -> a));

        TrainingPlan p = new TrainingPlan();
        p.setName(I18n.t(t.name()));
        p.setDescription(I18n.t(t.description()));
        p.setOwner(owner);
        int dayPos = 0;
        for (Day d : t.days()) {
            TrainingDay day = new TrainingDay();
            day.setName(d.name());
            day.setPosition(dayPos++);
            int pos = 0;
            for (Item it : d.items()) {
                Exercise ex = byName.get(it.exercise());
                if (ex == null) continue; // exercise removed from the database – skip it
                DayExercise de = new DayExercise();
                de.setExercise(ex);
                de.setPosition(pos++);
                de.setSets(it.sets());
                de.setRepsMin(it.repsMin());
                de.setRepsMax(it.repsMax());
                de.setRestSeconds(it.rest());
                day.addExercise(de);
            }
            p.addDay(day);
        }
        return p;
    }
}
