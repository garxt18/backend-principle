package com.backendprinciple.playground.auth;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.user.User;
import com.backendprinciple.playground.user.UserRepository;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * "Forgot password" in two steps:
 * <ol>
 *   <li>{@link #requestReset}: email a one-time link. The answer is the same whether or not the email has an
 *       account, so the form cannot be used to find out who is registered.</li>
 *   <li>{@link #resetPassword}: the link's token sets a new password and logs out every device.</li>
 * </ol>
 */
@Service
public class PasswordResetService {

    /** At most this many links per account per hour, so the form cannot be used to flood someone's inbox. */
    static final int MAX_LINKS_PER_HOUR = 3;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final PasswordResetTokenRepository tokens;
    private final RefreshTokenService refreshTokens;
    private final PasswordEncoder passwordEncoder;
    private final ResetMailer mailer;
    private final PasswordResetProperties props;
    private final Clock clock;

    public PasswordResetService(UserRepository users, PasswordResetTokenRepository tokens,
                                RefreshTokenService refreshTokens, PasswordEncoder passwordEncoder,
                                ResetMailer mailer, PasswordResetProperties props, Clock clock) {
        this.users = users;
        this.tokens = tokens;
        this.refreshTokens = refreshTokens;
        this.passwordEncoder = passwordEncoder;
        this.mailer = mailer;
        this.props = props;
        this.clock = clock;
    }

    /**
     * @param baseUrl the site address to put in the link when {@code app.password-reset.public-url} is not set
     */
    @Transactional
    public void requestReset(String email, String baseUrl) {
        users.findByEmail(User.normalizeEmail(email)).filter(User::isEnabled).ifPresent(user -> {
            Instant now = clock.instant();
            if (tokens.countCreatedSince(user.getId(), now.minus(Duration.ofHours(1))) >= MAX_LINKS_PER_HOUR) {
                return; // silently: same answer as for an unknown email
            }
            tokens.spendAllForUser(user.getId(), now);
            byte[] bytes = new byte[32];
            RANDOM.nextBytes(bytes);
            String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            tokens.save(new PasswordResetToken(user.getId(), RefreshTokenService.hash(raw), now, now.plus(props.linkTtl())));
            mailer.sendResetLink(user.getEmail(), user.getDisplayName(), linkBase(baseUrl) + "/reset-password?token=" + raw);
        });
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        Instant now = clock.instant();
        PasswordResetToken token = tokens.findByTokenHash(RefreshTokenService.hash(rawToken))
                .filter(t -> t.isUsable(now))
                .orElseThrow(() -> ApiException.badRequest("This reset link is invalid or has expired. Ask for a new one."));
        User user = users.findById(token.getUserId())
                .filter(User::isEnabled)
                .orElseThrow(() -> ApiException.badRequest("This reset link is invalid or has expired. Ask for a new one."));
        user.changePassword(passwordEncoder.encode(newPassword));
        token.markUsed(now);
        tokens.spendAllForUser(user.getId(), now);
        refreshTokens.revokeAllForUser(user.getId()); // whoever knew the old password is logged out everywhere
    }

    private String linkBase(String baseUrl) {
        String configured = props.publicUrl();
        String base = configured == null || configured.isBlank() ? baseUrl : configured;
        return base.strip().replaceAll("/+$", "");
    }
}
