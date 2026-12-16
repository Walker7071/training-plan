package com.trainingplan.repo;

import com.trainingplan.domain.TrainingDay;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrainingDayRepository extends JpaRepository<TrainingDay, Long> {
}
