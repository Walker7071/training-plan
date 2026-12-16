package com.trainingplan.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "billing_accounts")
@Getter
@Setter
@NoArgsConstructor
public class BillingAccount {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "stripe_customer_id")
    private String stripeCustomerId;

    @Column(name = "stripe_subscription_id")
    private String stripeSubscriptionId;

    @Column(nullable = false)
    private String status = "none";

    @Column(name = "current_period_end")
    private Instant currentPeriodEnd;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    /** Plan PRO obowiązuje dla aktywnej lub próbnej subskrypcji. */
    public boolean isPro() {
        return "active".equals(status) || "trialing".equals(status) || "past_due".equals(status);
    }
}
