package com.backendprinciple.playground.user;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * APP_ADMIN_EMAIL names the one admin. On startup an existing account with that email is promoted; if there is
 * none yet, it becomes ADMIN when it signs up (see AuthService), or is created right away when APP_ADMIN_PASSWORD
 * is also set. Every other account is a normal USER.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;

    public AdminBootstrap(UserRepository users, PasswordEncoder passwordEncoder,
                          @Value("${app.admin.email:}") String email,
                          @Value("${app.admin.password:}") String password) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (email.isBlank()) {
            return;
        }
        String normalized = User.normalizeEmail(email);
        var existing = users.findByEmail(normalized);
        if (existing.isPresent()) {
            // An account you already made (email or Google) is promoted; no admin password needed.
            User u = existing.get();
            if (u.getRole() != Role.ADMIN) {
                u.setRole(Role.ADMIN);
                log.info("Promoted {} to ADMIN", normalized);
            }
            return;
        }
        // No account yet: it becomes ADMIN when it signs up. Create it now only if a password was given too.
        if (password.isBlank()) {
            log.info("APP_ADMIN_EMAIL is set - {} becomes ADMIN when it signs up", normalized);
            return;
        }
        if (password.length() < 12) {
            log.warn("APP_ADMIN_PASSWORD is shorter than 12 characters - admin not created");
            return;
        }
        users.save(new User(normalized, passwordEncoder.encode(password), "Admin", Role.ADMIN));
        log.info("Created admin account {}", normalized);
    }
}
