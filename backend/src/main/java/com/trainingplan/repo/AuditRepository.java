package com.trainingplan.repo;

import com.trainingplan.domain.AuditEntry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditRepository extends JpaRepository<AuditEntry, Long> {
    @EntityGraph(attributePaths = "actor")
    Page<AuditEntry> findBySubjectIdOrderByAtDesc(Long subjectId, Pageable pageable);
}
