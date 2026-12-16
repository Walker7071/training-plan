package com.trainingplan.service.export;

import com.trainingplan.dto.PlanDtos.DayDto;
import com.trainingplan.dto.PlanDtos.DayExerciseDto;
import com.trainingplan.dto.PlanDtos.PlanDto;
import org.apache.poi.xwpf.usermodel.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;

@Component
public class DocxPlanExporter implements PlanExporter {
    @Override
    public String format() {
        return "docx";
    }

    @Override
    public String contentType() {
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    }

    @Override
    public byte[] export(PlanDto plan) throws Exception {
        try (XWPFDocument doc = new XWPFDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            run(doc.createParagraph(), plan.name(), 22, true, "1E40AF");
            if (plan.description() != null) run(doc.createParagraph(), plan.description(), 11, false, null);
            String meta = "Właściciel: " + plan.ownerName() + (plan.createdByName() != null ? "  •  Przygotował(a): " + plan.createdByName() : "")
                    + "  •  Dni treningowe: " + plan.days().size();
            run(doc.createParagraph(), meta, 9, false, "6B7280");

            for (DayDto day : plan.days()) {
                XWPFParagraph h = doc.createParagraph();
                h.setSpacingBefore(240);
                run(h, "Dzień " + (day.position() + 1) + " – " + day.name(), 14, true, null);
                if (day.notes() != null) {
                    XWPFRun r = doc.createParagraph().createRun();
                    r.setItalic(true);
                    r.setFontSize(9);
                    r.setText(day.notes());
                }
                if (day.exercises().isEmpty()) {
                    run(doc.createParagraph(), "Brak ćwiczeń.", 9, false, "6B7280");
                    continue;
                }
                XWPFTable table = doc.createTable(day.exercises().size() + 1, 6);
                table.setWidth("100%");
                table.setInsideHBorder(XWPFTable.XWPFBorderType.SINGLE, 4, 0, "BBBBBB");
                table.setInsideVBorder(XWPFTable.XWPFBorderType.SINGLE, 4, 0, "BBBBBB");
                table.setTopBorder(XWPFTable.XWPFBorderType.SINGLE, 4, 0, "BBBBBB");
                table.setBottomBorder(XWPFTable.XWPFBorderType.SINGLE, 4, 0, "BBBBBB");
                table.setLeftBorder(XWPFTable.XWPFBorderType.SINGLE, 4, 0, "BBBBBB");
                table.setRightBorder(XWPFTable.XWPFBorderType.SINGLE, 4, 0, "BBBBBB");

                String[] heads = {"#", "Ćwiczenie", "Serie × powt.", "Przerwa", "Obciążenie", "Mięśnie"};
                XWPFTableRow header = table.getRow(0);
                for (int c = 0; c < heads.length; c++) {
                    XWPFTableCell cell = header.getCell(c);
                    cell.setColor("E5E7EB");
                    set(cell, heads[c], true);
                }
                int i = 1;
                for (DayExerciseDto e : day.exercises()) {
                    XWPFTableRow row = table.getRow(i);
                    set(row.getCell(0), String.valueOf(i), false);
                    set(row.getCell(1), e.exerciseName() + PlanFormat.superset(e) + (e.notes() != null ? "\n" + e.notes() : ""), false);
                    set(row.getCell(2), PlanFormat.sets(e), false);
                    set(row.getCell(3), PlanFormat.rest(e), false);
                    set(row.getCell(4), PlanFormat.load(e), false);
                    String sec = PlanFormat.secondaryMuscles(e);
                    set(row.getCell(5), PlanFormat.primaryMuscles(e) + ("–".equals(sec) ? "" : "\n+ " + sec), false);
                    i++;
                }
            }
            doc.write(out);
            return out.toByteArray();
        }
    }

    private static void run(XWPFParagraph p, String text, int size, boolean bold, String color) {
        XWPFRun r = p.createRun();
        r.setText(text);
        r.setFontSize(size);
        r.setBold(bold);
        if (color != null) r.setColor(color);
    }

    private static void set(XWPFTableCell cell, String text, boolean bold) {
        XWPFParagraph p = cell.getParagraphs().get(0);
        String[] lines = text.split("\n");
        XWPFRun r = p.createRun();
        r.setFontSize(9);
        r.setBold(bold);
        for (int i = 0; i < lines.length; i++) {
            r.setText(lines[i]);
            if (i < lines.length - 1) r.addBreak();
        }
    }
}
