package com.backendprinciple.playground.auth;

import com.backendprinciple.playground.common.security.SecureTokens;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Type-safe binding of the {@code app.jwt.*} settings. Startup fails fast if they are invalid.
 *
 * <p>A signing key that is written in a public repository is no key at all: anyone could sign an admin token with it.
 * So there is no default. Without APP_JWT_SECRET (or with one of the old example values) a random key is made at
 * startup. A restart logs nobody out, because the browser then swaps its refresh cookie for a new access token.
 * Set the variable when you run more than one instance: they must share the key.
 */
@Validated
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(
        @NotBlank @Size(min = 32, message = "must be at least 32 characters for HS256") String secret,
        @NotBlank String issuer,
        @NotNull Duration accessTokenTtl,
        @NotNull Duration refreshTokenTtl,
        boolean secureCookie,
        /* two tabs refreshing with the same cookie within this window is a race, not theft */
        @NotNull Duration refreshReuseGrace) {

    private static final Logger log = LoggerFactory.getLogger(JwtProperties.class);
    /** Values that were once printed in this repository. */
    private static final Set<String> PUBLISHED = Set.of(
            "local-dev-only-secret-change-me-please-0123456789",
            "change-me-to-a-long-random-string-of-32+-chars",
            "replace-with-a-long-random-string");

    public JwtProperties {
        if (secret == null || secret.isBlank() || PUBLISHED.contains(secret.strip())) {
            log.info("APP_JWT_SECRET is not set (or still the example value): using a random key for this run");
            secret = SecureTokens.random();
        }
    }
}
