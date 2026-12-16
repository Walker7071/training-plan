package com.trainingplan.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "day_exercises")
@Getter
@Setter
@NoArgsConstructor
public class DayExercise {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "day_id")
    private TrainingDay day;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id")
    private Exercise exercise;

    @Column(nullable = false)
    private int position;

    @Column(nullable = false)
    private int sets;

    @Column(name = "reps_min", nullable = false)
    private int repsMin;

    @Column(name = "reps_max", nullable = false)
    private int repsMax;

    @Column(name = "rest_seconds")
    private Integer restSeconds;

    @Column(name = "target_weight")
    private BigDecimal targetWeight;

    @Column(name = "target_rpe")
    private BigDecimal targetRpe;

    /** Ćwiczenia z tym samym numerem w obrębie dnia tworzą superserię. */
    @Column(name = "superset_group")
    private Integer supersetGroup;

    private String notes;
}
