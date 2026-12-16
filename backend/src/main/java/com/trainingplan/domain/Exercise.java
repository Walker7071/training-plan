package com.trainingplan.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "exercises")
@Getter
@Setter
@NoArgsConstructor
public class Exercise {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Default (English) text. */
    @Column(nullable = false)
    private String name;

    /** Name in the language of the current request (falls back to the default text). */
    public String displayName() {
        return com.trainingplan.i18n.I18n.pick(name, namePl);
    }

    @Column(name = "name_pl")
    private String namePl;

    @Column(name = "description_pl", columnDefinition = "text")
    private String descriptionPl;

    @Column(name = "instructions_pl", columnDefinition = "text")
    private String instructionsPl;

    @Column(columnDefinition = "text")
    private String description;

    @Column(columnDefinition = "text")
    private String instructions;

    @Column(name = "video_url", length = 500)
    private String videoUrl;

    @Column(name = "image_key", length = 200)
    private String imageKey;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Equipment equipment;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Difficulty difficulty;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ExerciseCategory category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ApprovalStatus status = ApprovalStatus.PENDING;

    @Column(name = "rejection_reason")
    private String rejectionReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @OneToMany(mappedBy = "exercise", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExerciseMuscle> muscles = new ArrayList<>();
}
