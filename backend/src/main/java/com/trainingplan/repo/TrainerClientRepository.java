package com.trainingplan.repo;

import com.trainingplan.domain.InvitationStatus;
import com.trainingplan.domain.TrainerClient;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TrainerClientRepository extends JpaRepository<TrainerClient, Long> {
    Optional<TrainerClient> findByTrainerIdAndClientId(Long trainerId, Long clientId);

    boolean existsByTrainerIdAndClientIdAndStatus(Long trainerId, Long clientId, InvitationStatus status);

    List<TrainerClient> findByTrainerIdAndStatusInOrderByCreatedAtDesc(Long trainerId, Collection<InvitationStatus> statuses);

    List<TrainerClient> findByClientIdAndStatusInOrderByCreatedAtDesc(Long clientId, Collection<InvitationStatus> statuses);

    long countByTrainerIdAndStatusIn(Long trainerId, Collection<InvitationStatus> statuses);
}
