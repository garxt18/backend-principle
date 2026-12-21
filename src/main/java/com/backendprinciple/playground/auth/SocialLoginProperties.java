package com.backendprinciple.playground.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * "Continue with Google" and "Continue with GitHub" ({@code app.social-login.*}). A provider without a client id and
 * secret is off: its button does not appear, and the app works with email + password alone.
 *
 * @param publicUrl the site's public address, e.g. https://backend-playground.onrender.com. Providers only accept the
 *                  exact redirect URL registered with them, so we build it from this instead of trusting proxy
 *                  headers. Empty = derive it from the request.
 */
@ConfigurationProperties(prefix = "app.social-login")
public record SocialLoginProperties(Client google, Client github, String publicUrl) {

    public record Client(String clientId, String clientSecret) {
        boolean configured() {
            return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
        }
    }

    public SocialLoginProperties {
        google = google == null ? new Client(null, null) : google;
        github = github == null ? new Client(null, null) : github;
    }

    public String redirectUri() {
        String base = publicUrl == null || publicUrl.isBlank() ? "{baseUrl}" : publicUrl.strip().replaceAll("/+$", "");
        return base + "/login/oauth2/code/{registrationId}";
    }
}
