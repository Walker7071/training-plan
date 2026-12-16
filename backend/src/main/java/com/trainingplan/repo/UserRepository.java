package com.trainingplan.repo;

import com.trainingplan.domain.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    long countByRole(com.trainingplan.domain.Role role);

    @Query("""
            select u from User u
            where :q is null or lower(u.email) like lower(concat('%', cast(:q as string), '%'))
               or lower(u.displayName) like lower(concat('%', cast(:q as string), '%'))
            """)
    Page<User> search(@Param("q") String q, Pageable pageable);
}
