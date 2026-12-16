package com.trainingplan.repo;

import com.trainingplan.domain.TrainingPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PlanRepository extends JpaRepository<TrainingPlan, Long> {
    List<TrainingPlan> findByOwnerIdOrderByUpdatedAtDesc(Long ownerId);

    Optional<TrainingPlan> findByShareToken(String token);
}
