package com.trainingplan.repo;

import com.trainingplan.domain.Muscle;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface MuscleRepository extends JpaRepository<Muscle, Long> {
    List<Muscle> findAllByOrderBySortOrderAsc();

    List<Muscle> findByCodeIn(Collection<String> codes);
}
