package com.trainingplan.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "workout_sets")
@Getter
@Setter
@NoArgsConstructor
public class WorkoutSet {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "session_id")
    private WorkoutSession session;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id")
    private Exercise exercise;

    @Column(name = "exercise_position", nullable = false)
    private int exercisePosition;

    @Column(name = "set_number", nullable = false)
    private int setNumber;

    @Column(name = "planned_reps")
    private Integer plannedReps;

    private Integer reps;

    private BigDecimal weight;

    private BigDecimal rpe;

    private boolean completed;
}
