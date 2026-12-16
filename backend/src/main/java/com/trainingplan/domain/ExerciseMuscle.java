package com.trainingplan.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "exercise_muscles")
@Getter
@Setter
@NoArgsConstructor
public class ExerciseMuscle {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id")
    private Exercise exercise;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "muscle_id")
    private Muscle muscle;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MuscleRole role;

    public ExerciseMuscle(Exercise exercise, Muscle muscle, MuscleRole role) {
        this.exercise = exercise;
        this.muscle = muscle;
        this.role = role;
    }
}
