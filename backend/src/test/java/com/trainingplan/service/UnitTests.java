package com.trainingplan.service;

import com.trainingplan.domain.MuscleRole;
import com.trainingplan.dto.ExerciseDtos.ExerciseMuscleDto;
import com.trainingplan.dto.PlanDtos.*;
import com.trainingplan.service.export.DocxPlanExporter;
import com.trainingplan.service.export.PdfPlanExporter;
import com.trainingplan.service.export.PlanFormat;
import com.trainingplan.service.export.TxtPlanExporter;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class UnitTests {

    private static PlanDto samplePlan() {
        var ex = new DayExerciseDto(1L, 10L, "Przysiad ze sztangą", null, List.of(
                new ExerciseMuscleDto("quadriceps", "Czworogłowy uda", MuscleRole.PRIMARY),
                new ExerciseMuscleDto("glutes", "Pośladki", MuscleRole.SECONDARY)),
                0, 4, 5, 8, 180, new BigDecimal("100.00"), new BigDecimal("8.5"), null, "Głęboko, żółć łódź");
        var day = new DayDto(1L, "Nogi – żółw", 0, "Notatka", List.of(ex));
        return new PlanDto(1L, "Mój plan ąęłńóśźż", "Opis", 1L, "Właściciel", null, null, Instant.now(), Instant.now(), List.of(day));
    }

    @Test
    void epleyOneRepMax() {
        assertThat(StatsService.estimateOneRm(100, 1)).isEqualTo(100);
        assertThat(StatsService.estimateOneRm(100, 10)).isEqualTo(100 * (1 + 10 / 30.0));
    }

    @Test
    void formatting() {
        var e = samplePlan().days().get(0).exercises().get(0);
        assertThat(PlanFormat.sets(e)).isEqualTo("4 × 5–8");
        assertThat(PlanFormat.rest(e)).isEqualTo("180 s");
        assertThat(PlanFormat.load(e)).isEqualTo("100 kg, RPE 8.5");
        assertThat(PlanFormat.safeFileName("Mój plan Łódź!")).isEqualTo("moj-plan-lodz");
    }

    @Test
    void exportersProduceValidFiles() throws Exception {
        PlanDto plan = samplePlan();
        byte[] pdf = new PdfPlanExporter().export(plan);
        assertThat(new String(pdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-");
        byte[] docx = new DocxPlanExporter().export(plan);
        assertThat(new String(docx, 0, 2, StandardCharsets.US_ASCII)).isEqualTo("PK");
        String txt = new String(new TxtPlanExporter().export(plan), StandardCharsets.UTF_8);
        assertThat(txt).contains("Mój plan ąęłńóśźż", "4 × 5–8", "Czworogłowy uda");
    }
}
