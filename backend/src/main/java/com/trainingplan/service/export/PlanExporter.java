package com.trainingplan.service.export;

import com.trainingplan.dto.PlanDtos.PlanDto;

/** Strategy for exporting a plan to a specific file format. A new format = a new bean implementation. */
public interface PlanExporter {
    /** Extension without the dot, e.g. "pdf" – also serves as the format key. */
    String format();

    String contentType();

    byte[] export(PlanDto plan) throws Exception;
}
