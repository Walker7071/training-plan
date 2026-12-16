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

/** Tworzy konto administratora (oraz opcjonalnie konta demo) przy pierwszym uruchomieniu. */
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
            create("trener@trainingplan.local", "Trener123!", "Trener Tomek", Role.TRAINER);
            create("user@trainingplan.local", "User1234!", "Ania Kowalska", Role.USER);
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
        log.info("Utworzono konto {} ({})", email, role);
    }
}
