package com.trainingplan.repo;

import com.trainingplan.domain.WorkoutSession;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface WorkoutSessionRepository extends JpaRepository<WorkoutSession, Long> {
    Page<WorkoutSession> findByUserIdOrderByStartedAtDesc(Long userId, Pageable pageable);

    long countByUserId(Long userId);

    long countByUserIdAndFinishedAtNotNull(Long userId);

    @Query("select s from WorkoutSession s where s.user.id = :uid and s.startedAt >= :from order by s.startedAt")
    List<WorkoutSession> findSince(@Param("uid") Long userId, @Param("from") Instant from);
}
