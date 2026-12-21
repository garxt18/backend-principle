package com.backendprinciple.playground.user;

import com.backendprinciple.playground.auth.RefreshTokenService;
import com.backendprinciple.playground.common.validation.ValidPassword;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Makes the account in APP_ADMIN_EMAIL the admin, but only with proof that it belongs to the site owner:
 * <ul>
 *   <li>APP_ADMIN_PASSWORD is set: whoever can set it controls the server. The account is created with it, or an
 *       existing one gets it as its new password and is logged out everywhere.</li>
 *   <li>The account is linked to Google or GitHub, which have verified the address.</li>
 * </ul>
 * An account that merely typed the address into the sign-up form is never promoted.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    static final int MIN_PASSWORD_LENGTH = 12;

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokens;
    private final String email;
    private final String password;

    public AdminBootstrap(UserRepository users, PasswordEncoder passwordEncoder, RefreshTokenService refreshTokens,
                          @Value("${app.admin.email:}") String email,
                          @Value("${app.admin.password:}") String password) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.refreshTokens = refreshTokens;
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
        User user = users.findByEmail(normalized).orElse(null);
        if (user != null && user.getRole() == Role.ADMIN) {
            return;
        }
        if (user != null && user.emailProven()) {
            user.setRole(Role.ADMIN);
            log.info("Promoted {} to ADMIN (verified by Google or GitHub)", normalized);
        } else if (password.isBlank()) {
            log.info("{} becomes ADMIN when it signs in with Google or GitHub. Without those, set APP_ADMIN_PASSWORD.", normalized);
        } else if (password.length() < MIN_PASSWORD_LENGTH || !ValidPassword.Validator.fitsBcrypt(password)) {
            log.warn("APP_ADMIN_PASSWORD must be {}-{} characters - no admin was set up", MIN_PASSWORD_LENGTH, ValidPassword.MAX_BYTES);
        } else if (user == null) {
            users.save(new User(normalized, passwordEncoder.encode(password), "Admin", Role.ADMIN));
            log.info("Created admin account {}", normalized);
        } else {
            user.changePassword(passwordEncoder.encode(password));
            user.setRole(Role.ADMIN);
            refreshTokens.revokeAllForUser(user.getId());
            log.info("Promoted {} to ADMIN; its password is now APP_ADMIN_PASSWORD", normalized);
        }
    }
}
