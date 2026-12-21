package com.backendprinciple.playground.auth;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.common.security.SecureTokens;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RefreshTokenService {

    private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);

    private final RefreshTokenRepository repository;
    private final JwtProperties props;
    private final Clock clock;

    public RefreshTokenService(RefreshTokenRepository repository, JwtProperties props, Clock clock) {
        this.repository = repository;
        this.props = props;
        this.clock = clock;
    }

    /** Result of issuing or rotating: the raw token (sent to the browser once) and the owner. */
    public record Issued(String rawToken, UUID userId) {
    }

    @Transactional
    public Issued issueNewFamily(UUID userId) {
        return issue(userId, UUID.randomUUID());
    }

    /**
     * Exchanges a valid refresh token for a new one. Presenting an already-used token means it was
     * probably stolen, so the whole family is revoked and the user must log in again.
     * <p>noRollbackFor: the family revocation must be committed even though we then reject the request.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public Issued rotate(String rawToken) {
        RefreshToken current = repository.findByTokenHash(SecureTokens.sha256(rawToken))
                .orElseThrow(() -> ApiException.unauthorized("Session expired - please log in again"));
        Instant now = clock.instant();
        if (current.isRevoked() && isConcurrentRefresh(current, now)) {
            // Two tabs (or a restored browser session) refreshed with the same cookie a moment apart.
            // That is not theft: the session is still alive, so give this tab a token of its own.
            return issue(current.getUserId(), current.getFamilyId());
        }
        if (current.isRevoked()) {
            int revoked = repository.revokeFamily(current.getFamilyId(), now);
            log.warn("Refresh token reuse detected for user {} - revoked {} tokens", current.getUserId(), revoked);
            throw ApiException.unauthorized("Session expired - please log in again");
        }
        if (current.getExpiresAt().isBefore(now)) {
            throw ApiException.unauthorized("Session expired - please log in again");
        }
        current.revoke(now);
        return issue(current.getUserId(), current.getFamilyId());
    }

    /**
     * Grace window for refresh races: the token was rotated (not logged out - the family still has a live
     * token) only a few seconds ago. Outside this window, reuse still revokes the whole family.
     */
    private boolean isConcurrentRefresh(RefreshToken token, Instant now) {
        return token.getRevokedAt().isAfter(now.minus(props.refreshReuseGrace()))
                && repository.existsByFamilyIdAndRevokedAtIsNullAndExpiresAtAfter(token.getFamilyId(), now);
    }

    @Transactional
    public void revoke(String rawToken) {
        repository.findByTokenHash(SecureTokens.sha256(rawToken))
                .ifPresent(t -> repository.revokeFamily(t.getFamilyId(), clock.instant()));
    }

    @Transactional
    public void revokeAllForUser(UUID userId) {
        repository.revokeAllForUser(userId, clock.instant());
    }

    /** Housekeeping: drop tokens that expired more than a day ago. Runs hourly. */
    @Scheduled(cron = "0 17 * * * *")
    @Transactional
    public void purgeExpired() {
        int removed = repository.deleteExpiredBefore(clock.instant().minus(1, ChronoUnit.DAYS));
        if (removed > 0) {
            log.info("Purged {} expired refresh tokens", removed);
        }
    }

    private Issued issue(UUID userId, UUID familyId) {
        String raw = SecureTokens.random();
        Instant now = clock.instant();
        repository.save(new RefreshToken(userId, SecureTokens.sha256(raw), familyId, now, now.plus(props.refreshTokenTtl())));
        return new Issued(raw, userId);
    }
}
