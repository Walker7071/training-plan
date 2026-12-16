package com.trainingplan.repo;

import com.trainingplan.domain.WorkoutSet;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface WorkoutSetRepository extends JpaRepository<WorkoutSet, Long> {

    @Query("""
            select s from WorkoutSet s join fetch s.session ss join fetch s.exercise e
            where ss.user.id = :uid and s.completed = true and ss.startedAt >= :from
            """)
    List<WorkoutSet> findCompletedSince(@Param("uid") Long userId, @Param("from") Instant from);

    @Query("""
            select s from WorkoutSet s join fetch s.session ss join fetch s.exercise e
            where ss.user.id = :uid and s.completed = true and e.id = :eid
            order by ss.startedAt
            """)
    List<WorkoutSet> findCompletedForExercise(@Param("uid") Long userId, @Param("eid") Long exerciseId);

    @Query("""
            select s from WorkoutSet s join fetch s.session ss join fetch s.exercise e
            where ss.user.id = :uid and s.completed = true and s.weight is not null and s.reps is not null
            """)
    List<WorkoutSet> findAllCompletedWithLoad(@Param("uid") Long userId);

    @Query("""
            select s from WorkoutSet s join s.session ss
            where ss.user.id = :uid and s.exercise.id = :eid and s.completed = true and s.weight is not null
            order by ss.startedAt desc, s.setNumber desc
            """)
    List<WorkoutSet> findLastForExercise(@Param("uid") Long userId, @Param("eid") Long exerciseId, Pageable pageable);
}
