package com.trainingplan.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.LocalDate;

public final class MeasurementDtos {
    private MeasurementDtos() {}

    public record MeasurementDto(Long id, LocalDate measuredOn, BigDecimal weightKg, BigDecimal bodyFatPercent,
                                 BigDecimal chestCm, BigDecimal waistCm, BigDecimal hipsCm, BigDecimal bicepsCm,
                                 BigDecimal thighCm) {}

    public record MeasurementRequest(@NotNull LocalDate measuredOn,
                                     @DecimalMin("20") @DecimalMax("500") BigDecimal weightKg,
                                     @DecimalMin("1") @DecimalMax("70") BigDecimal bodyFatPercent,
                                     @DecimalMin("20") @DecimalMax("300") BigDecimal chestCm,
                                     @DecimalMin("20") @DecimalMax("300") BigDecimal waistCm,
                                     @DecimalMin("20") @DecimalMax("300") BigDecimal hipsCm,
                                     @DecimalMin("10") @DecimalMax("100") BigDecimal bicepsCm,
                                     @DecimalMin("20") @DecimalMax("150") BigDecimal thighCm) {}
}
