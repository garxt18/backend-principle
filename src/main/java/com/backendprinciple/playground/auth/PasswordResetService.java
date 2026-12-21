package com.backendprinciple.playground.auth;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.common.security.SecureTokens;
import com.backendprinciple.playground.user.User;
import com.backendprinciple.playground.user.UserRepository;
import java.net.URI;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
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
    private static final Set<String> LOCAL_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]");
    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);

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
     * @param requestUrl the address this request came in on; only used for the link while developing on localhost
     */
    @Transactional
    public void requestReset(String email, String requestUrl) {
        Optional<String> site = siteUrl(requestUrl);
        if (site.isEmpty()) {
            log.error("Password reset is off: set APP_PUBLIC_URL to the address of this site, e.g. https://learn.example.com");
            return;
        }
        users.findByEmail(User.normalizeEmail(email)).filter(User::isEnabled).ifPresent(user -> {
            Instant now = clock.instant();
            if (tokens.countCreatedSince(user.getId(), now.minus(Duration.ofHours(1))) >= MAX_LINKS_PER_HOUR) {
                return; // silently: same answer as for an unknown email
            }
            tokens.spendAllForUser(user.getId(), now);
            String raw = SecureTokens.random();
            tokens.save(new PasswordResetToken(user.getId(), SecureTokens.sha256(raw), now, now.plus(props.linkTtl())));
            mailer.sendResetLink(user.getEmail(), user.getDisplayName(), site.get() + "/reset-password?token=" + raw);
        });
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        Instant now = clock.instant();
        PasswordResetToken token = tokens.findByTokenHash(SecureTokens.sha256(rawToken))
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

    /** Housekeeping: used and expired links are worthless after a day. Runs hourly. */
    @Scheduled(cron = "0 27 * * * *")
    @Transactional
    public void purgeExpired() {
        tokens.deleteExpiredBefore(clock.instant().minus(Duration.ofDays(1)));
    }

    /**
     * The address to put in the email. The request's own address comes from the Host header, which the sender
     * controls: with a forged one the victim's link would lead to the attacker's server. So it is trusted only on
     * localhost, and a real site must be configured with APP_PUBLIC_URL.
     */
    private Optional<String> siteUrl(String requestUrl) {
        String configured = props.publicUrl();
        if (configured != null && !configured.isBlank()) {
            return Optional.of(configured.strip().replaceAll("/+$", ""));
        }
        return LOCAL_HOSTS.contains(URI.create(requestUrl).getHost())
                ? Optional.of(requestUrl.replaceAll("/+$", "")) : Optional.empty();
    }
}
