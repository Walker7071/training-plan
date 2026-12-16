package com.trainingplan.service.export;

import com.trainingplan.dto.PlanDtos.PlanDto;

/** Strategia eksportu planu do konkretnego formatu pliku. Nowy format = nowa implementacja beana. */
public interface PlanExporter {
    /** Rozszerzenie bez kropki, np. "pdf" – służy też jako klucz formatu. */
    String format();

    String contentType();

    byte[] export(PlanDto plan) throws Exception;
}
