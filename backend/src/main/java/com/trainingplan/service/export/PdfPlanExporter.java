package com.trainingplan.service.export;

import com.lowagie.text.*;
import com.lowagie.text.pdf.*;
import com.trainingplan.dto.PlanDtos.DayDto;
import com.trainingplan.dto.PlanDtos.DayExerciseDto;
import com.trainingplan.dto.PlanDtos.PlanDto;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;

@Component
public class PdfPlanExporter implements PlanExporter {
    private static final Color BRAND = new Color(0x1E, 0x40, 0xAF);
    private static final Color HEADER_BG = new Color(0xE5, 0xE7, 0xEB);
    private static final Color MUTED = new Color(0x6B, 0x72, 0x80);

    @Override
    public String format() {
        return "pdf";
    }

    @Override
    public String contentType() {
        return "application/pdf";
    }

    @Override
    public byte[] export(PlanDto plan) throws Exception {
        // Helvetica z kodowaniem CP1250 – obsługuje polskie znaki bez osadzania fontu
        BaseFont bf = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.CP1250, BaseFont.NOT_EMBEDDED);
        BaseFont bfBold = BaseFont.createFont(BaseFont.HELVETICA_BOLD, BaseFont.CP1250, BaseFont.NOT_EMBEDDED);
        Font title = new Font(bfBold, 22, Font.NORMAL, BRAND);
        Font h2 = new Font(bfBold, 14, Font.NORMAL, Color.BLACK);
        Font normal = new Font(bf, 10);
        Font bold = new Font(bfBold, 10);
        Font small = new Font(bf, 8, Font.NORMAL, MUTED);
        Font th = new Font(bfBold, 9);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 36, 36, 40, 44);
        PdfWriter writer = PdfWriter.getInstance(doc, out);
        writer.setPageEvent(new Footer(small));
        doc.addTitle(plan.name());
        doc.addCreator("Training Plan");
        doc.open();

        doc.add(new Paragraph(plan.name(), title));
        if (plan.description() != null) {
            Paragraph d = new Paragraph(plan.description(), normal);
            d.setSpacingBefore(4);
            doc.add(d);
        }
        String meta = "Właściciel: " + plan.ownerName() + (plan.createdByName() != null ? "  •  Przygotował(a): " + plan.createdByName() : "")
                + "  •  Dni treningowe: " + plan.days().size();
        Paragraph mp = new Paragraph(meta, small);
        mp.setSpacingBefore(4);
        mp.setSpacingAfter(10);
        doc.add(mp);

        for (DayDto day : plan.days()) {
            Paragraph dh = new Paragraph("Dzień " + (day.position() + 1) + " – " + day.name(), h2);
            dh.setSpacingBefore(10);
            dh.setSpacingAfter(4);
            dh.setKeepTogether(true);
            doc.add(dh);
            if (day.notes() != null) {
                Paragraph n = new Paragraph(day.notes(), new Font(bf, 9, Font.ITALIC, MUTED));
                n.setSpacingAfter(4);
                doc.add(n);
            }
            if (day.exercises().isEmpty()) {
                doc.add(new Paragraph("Brak ćwiczeń.", small));
                continue;
            }
            PdfPTable t = new PdfPTable(new float[]{0.6f, 4.2f, 1.5f, 1.2f, 1.6f, 3.6f});
            t.setWidthPercentage(100);
            t.setHeaderRows(1);
            for (String h : new String[]{"#", "Ćwiczenie", "Serie × powt.", "Przerwa", "Obciążenie", "Mięśnie"}) {
                PdfPCell c = new PdfPCell(new Phrase(h, th));
                c.setBackgroundColor(HEADER_BG);
                c.setPadding(5);
                c.setBorderColor(Color.LIGHT_GRAY);
                t.addCell(c);
            }
            int n = 1;
            for (DayExerciseDto e : day.exercises()) {
                Phrase name = new Phrase(e.exerciseName() + PlanFormat.superset(e), bold);
                if (e.notes() != null) name.add(new Phrase("\n" + e.notes(), small));
                Phrase muscles = new Phrase(PlanFormat.primaryMuscles(e), normal);
                if (!"–".equals(PlanFormat.secondaryMuscles(e))) {
                    muscles.add(new Phrase("\n+ " + PlanFormat.secondaryMuscles(e), small));
                }
                cell(t, new Phrase(String.valueOf(n++), normal));
                cell(t, name);
                cell(t, new Phrase(PlanFormat.sets(e), normal));
                cell(t, new Phrase(PlanFormat.rest(e), normal));
                cell(t, new Phrase(PlanFormat.load(e), normal));
                cell(t, muscles);
            }
            doc.add(t);
        }
        doc.close();
        return out.toByteArray();
    }

    private static void cell(PdfPTable t, Phrase p) {
        PdfPCell c = new PdfPCell(p);
        c.setPadding(5);
        c.setBorderColor(Color.LIGHT_GRAY);
        t.addCell(c);
    }

    private static class Footer extends PdfPageEventHelper {
        private final Font font;

        Footer(Font font) {
            this.font = font;
        }

        @Override
        public void onEndPage(PdfWriter writer, Document document) {
            Phrase p = new Phrase("Training Plan  •  strona " + writer.getPageNumber(), font);
            ColumnText.showTextAligned(writer.getDirectContent(), Element.ALIGN_CENTER, p,
                    (document.right() + document.left()) / 2, document.bottom() - 18, 0);
        }
    }
}
