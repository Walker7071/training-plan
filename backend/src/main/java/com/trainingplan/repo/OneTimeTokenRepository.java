package com.trainingplan.repo;

import com.trainingplan.domain.OneTimeToken;
import com.trainingplan.domain.TokenType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;

public interface OneTimeTokenRepository extends JpaRepository<OneTimeToken, Long> {
    Optional<OneTimeToken> findByTokenHash(String tokenHash);

    @Modifying
    @Query("delete from OneTimeToken t where t.user.id = :userId and t.type = :type and t.usedAt is null")
    void deleteUnused(Long userId, TokenType type);

    @Modifying
    @Query("delete from OneTimeToken t where t.expiresAt < :cutoff")
    int deleteExpired(Instant cutoff);
}
