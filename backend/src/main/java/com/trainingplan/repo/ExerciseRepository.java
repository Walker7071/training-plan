package com.trainingplan.repo;

import com.trainingplan.domain.ApprovalStatus;
import com.trainingplan.domain.Exercise;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ExerciseRepository extends JpaRepository<Exercise, Long>, JpaSpecificationExecutor<Exercise> {
    Page<Exercise> findByStatus(ApprovalStatus status, Pageable pageable);

    long countByStatus(ApprovalStatus status);

    java.util.List<Exercise> findByCreatedByIdOrderByNameAsc(Long userId);

    java.util.List<Exercise> findByNameIn(java.util.Collection<String> names);
}
