package com.trainingplan.config;

import com.trainingplan.domain.Role;
import com.trainingplan.domain.User;
import com.trainingplan.repo.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Creates the administrator account (and optionally demo accounts) on first start. */
@Component
@RequiredArgsConstructor
@Slf4j
public class BootstrapData implements ApplicationRunner {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    @Override
    public void run(ApplicationArguments args) {
        var b = props.bootstrap();
        create(b.adminEmail(), b.adminPassword(), "Administrator", Role.ADMIN);
        if (b.seedDemo()) {
            create("trainer@trainingplan.local", "Trainer123!", "Coach Tom", Role.TRAINER);
            create("user@trainingplan.local", "User1234!", "Anna Smith", Role.USER);
        }
    }

    private void create(String email, String password, String name, Role role) {
        if (users.existsByEmailIgnoreCase(email)) return;
        User u = new User();
        u.setEmail(email.toLowerCase());
        u.setPasswordHash(encoder.encode(password));
        u.setDisplayName(name);
        u.setRole(role);
        u.setEmailVerified(true);
        u.setPrivacyAcceptedAt(java.time.Instant.now());
        u.setPrivacyVersion(props.privacyVersion());
        users.save(u);
        log.info("Created account {} ({})", email, role);
    }
}
