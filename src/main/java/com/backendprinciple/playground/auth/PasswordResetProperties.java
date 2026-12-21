package com.backendprinciple.playground.auth;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * "Forgot password" settings ({@code app.password-reset.*}).
 *
 * @param linkTtl   how long a reset link works
 * @param publicUrl the site's public address, used to build the link in the email (empty = only
 *                  works on localhost; a deployed site must set it)
 * @param mailFrom  the sender address of the email; when no SMTP server is configured the link is written to
 *                  the server log instead, so local development needs no mail account
 */
@ConfigurationProperties(prefix = "app.password-reset")
public record PasswordResetProperties(Duration linkTtl, String publicUrl, String mailFrom) {

    public PasswordResetProperties {
        linkTtl = linkTtl == null ? Duration.ofMinutes(30) : linkTtl;
    }
}
