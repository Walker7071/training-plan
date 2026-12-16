package com.trainingplan.repo;

import com.trainingplan.domain.BillingAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface BillingAccountRepository extends JpaRepository<BillingAccount, Long> {
    Optional<BillingAccount> findByStripeCustomerId(String customerId);
}
