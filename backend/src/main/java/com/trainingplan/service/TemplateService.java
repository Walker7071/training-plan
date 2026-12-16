package com.trainingplan.service;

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

/** Gotowe szablony planów oparte na ćwiczeniach z bazy startowej (migracja V2). */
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
            new Template("ppl", "Push / Pull / Legs", "Klasyczny podział 3-dniowy: pchanie, ciągnięcie, nogi.", List.of(
                    new Day("Push", List.of(
                            i("Wyciskanie sztangi leżąc", 4, 6, 8, 150),
                            i("Wyciskanie hantli na skosie dodatnim", 3, 8, 12, 90),
                            i("Wyciskanie żołnierskie (OHP)", 3, 6, 10, 120),
                            i("Unoszenie hantli bokiem", 3, 12, 15, 60),
                            i("Prostowanie ramion na wyciągu", 3, 10, 15, 60))),
                    new Day("Pull", List.of(
                            i("Podciąganie nachwytem", 4, 6, 10, 120),
                            i("Wiosłowanie sztangą", 3, 8, 10, 120),
                            i("Wiosłowanie na wyciągu siedząc", 3, 10, 12, 90),
                            i("Face pull", 3, 12, 15, 60),
                            i("Uginanie ramion ze sztangą", 3, 8, 12, 60))),
                    new Day("Legs", List.of(
                            i("Przysiad ze sztangą", 4, 5, 8, 180),
                            i("Rumuński martwy ciąg", 3, 8, 10, 120),
                            i("Wyciskanie nogami na suwnicy", 3, 10, 12, 90),
                            i("Uginanie nóg leżąc", 3, 10, 15, 60),
                            i("Wspięcia na palce stojąc", 4, 12, 15, 60))))),
            new Template("fullbody", "Full Body 3×", "Trening całego ciała trzy razy w tygodniu, dobry na start.", List.of(
                    new Day("Full Body A", List.of(
                            i("Przysiad ze sztangą", 3, 5, 8, 150),
                            i("Wyciskanie sztangi leżąc", 3, 6, 10, 120),
                            i("Wiosłowanie sztangą", 3, 8, 10, 120),
                            i("Plank (deska)", 3, 1, 1, 60))),
                    new Day("Full Body B", List.of(
                            i("Martwy ciąg", 3, 3, 5, 180),
                            i("Wyciskanie żołnierskie (OHP)", 3, 6, 10, 120),
                            i("Podciąganie nachwytem", 3, 5, 10, 120),
                            i("Wykroki z hantlami", 3, 10, 12, 90))),
                    new Day("Full Body C", List.of(
                            i("Przysiad goblet", 3, 10, 12, 90),
                            i("Wyciskanie hantli leżąc", 3, 8, 12, 90),
                            i("Wiosłowanie hantlą jednorącz", 3, 10, 12, 90),
                            i("Hip thrust", 3, 8, 12, 90),
                            i("Russian twist", 3, 15, 20, 45))))),
            new Template("upperlower", "Upper / Lower 4×", "Podział góra–dół, cztery dni w tygodniu.", List.of(
                    new Day("Upper A", List.of(
                            i("Wyciskanie sztangi leżąc", 4, 5, 8, 150),
                            i("Wiosłowanie sztangą", 4, 6, 10, 120),
                            i("Wyciskanie hantli nad głowę", 3, 8, 12, 90),
                            i("Uginanie ramion z hantlami (młotkowe)", 3, 10, 12, 60),
                            i("Wyciskanie francuskie", 3, 10, 12, 60))),
                    new Day("Lower A", List.of(
                            i("Przysiad ze sztangą", 4, 5, 8, 180),
                            i("Rumuński martwy ciąg", 3, 8, 10, 120),
                            i("Prostowanie nóg na maszynie", 3, 12, 15, 60),
                            i("Wspięcia na palce stojąc", 4, 12, 15, 60))),
                    new Day("Upper B", List.of(
                            i("Wyciskanie sztangi na ławce skośnej", 3, 6, 10, 120),
                            i("Podciąganie podchwytem", 4, 6, 10, 120),
                            i("Rozpiętki z hantlami", 3, 10, 15, 60),
                            i("Odwrotne rozpiętki", 3, 12, 15, 60),
                            i("Prostowanie ramion na wyciągu", 3, 10, 15, 60))),
                    new Day("Lower B", List.of(
                            i("Martwy ciąg", 3, 3, 6, 180),
                            i("Przysiad bułgarski", 3, 8, 10, 90),
                            i("Hip thrust", 3, 8, 12, 90),
                            i("Uginanie nóg leżąc", 3, 10, 15, 60),
                            i("Unoszenie nóg w zwisie", 3, 8, 15, 60)))))
    );

    public List<TemplateDto> list() {
        return TEMPLATES.stream().map(t -> new TemplateDto(t.key(), t.name(), t.description(), t.days().size())).toList();
    }

    @Transactional(readOnly = true)
    public TrainingPlan build(String key, User owner) {
        Template t = TEMPLATES.stream().filter(x -> x.key().equals(key)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Szablon"));
        Set<String> names = t.days().stream().flatMap(d -> d.items().stream()).map(Item::exercise).collect(Collectors.toSet());
        Map<String, Exercise> byName = exercises.findByNameIn(names).stream()
                .filter(e -> e.getStatus() == ApprovalStatus.APPROVED)
                .collect(Collectors.toMap(Exercise::getName, Function.identity(), (a, b) -> a));

        TrainingPlan p = new TrainingPlan();
        p.setName(t.name());
        p.setDescription(t.description());
        p.setOwner(owner);
        int dayPos = 0;
        for (Day d : t.days()) {
            TrainingDay day = new TrainingDay();
            day.setName(d.name());
            day.setPosition(dayPos++);
            int pos = 0;
            for (Item it : d.items()) {
                Exercise ex = byName.get(it.exercise());
                if (ex == null) continue; // ćwiczenie usunięte z bazy – pomijamy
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
