package com.trainingplan.service;

import com.trainingplan.i18n.I18n;
import com.trainingplan.dto.PlanDtos.PlanDto;
import com.trainingplan.security.AuthUser;
import com.trainingplan.service.export.PlanExporter;
import com.trainingplan.web.ApiException;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ExportService {
    public record ExportedFile(byte[] content, String contentType, String fileName) {}

    private final PlanService plans;
    private final Map<String, PlanExporter> exporters;

    private final MeterRegistry metrics;

    public ExportService(PlanService plans, List<PlanExporter> exporters, MeterRegistry metrics) {
        this.plans = plans;
        this.metrics = metrics;
        this.exporters = exporters.stream().collect(Collectors.toMap(PlanExporter::format, Function.identity()));
    }

    @Transactional(readOnly = true)
    public ExportedFile export(Long planId, String format, AuthUser me) {
        return export(plans.get(planId, me), format);
    }

    @Transactional(readOnly = true)
    public ExportedFile exportPublic(String token, String format) {
        return export(plans.getPublic(token), format);
    }

    private ExportedFile export(PlanDto plan, String format) {
        PlanExporter exporter = exporters.get(format == null ? "" : format.toLowerCase());
        if (exporter == null) {
            throw ApiException.badRequest(I18n.t("Unsupported format: %s. Available: %s", format, String.join(", ", exporters.keySet())));
        }
        Timer.Sample sample = Timer.start(metrics);
        try {
            return new ExportedFile(exporter.export(plan), exporter.contentType(),
                    com.trainingplan.service.export.PlanFormat.safeFileName(plan.name()) + "." + exporter.format());
        } catch (Exception e) {
            throw new IllegalStateException("Export failed", e);
        } finally {
            sample.stop(metrics.timer("tp_export_seconds", "format", exporter.format()));
        }
    }
}
