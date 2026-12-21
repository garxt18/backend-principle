package com.backendprinciple.playground.auth;

import com.backendprinciple.playground.common.error.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;

/**
 * "Continue with Google / GitHub" - the OAuth 2.0 authorization-code flow (Spring Boot lecture 39):
 * <pre>
 * Browser -> /oauth2/authorization/github -> GitHub sign-in -> /login/oauth2/code/github?code=...
 *         -> Spring exchanges the code for a token and reads who it is -> onLogin()
 *         -> our own refresh cookie is set -> redirect to the home page -> the React app refreshes as usual
 * </pre>
 * Google also signs an ID token (OpenID Connect), which already says whether the email is verified. GitHub does not,
 * so {@link GitHubUserService} asks GitHub's API for the verified address.
 *
 * <p>Only these redirect URLs use a (short-lived) HTTP session, to remember the OAuth "state"; the API stays
 * stateless. Active only when at least one provider is configured.
 */
@Configuration
@ConditionalOnExpression("(!'${app.social-login.google.client-id:}'.isBlank() and !'${app.social-login.google.client-secret:}'.isBlank())"
        + " or (!'${app.social-login.github.client-id:}'.isBlank() and !'${app.social-login.github.client-secret:}'.isBlank())")
public class SocialLoginConfig {

    private static final Logger log = LoggerFactory.getLogger(SocialLoginConfig.class);

    @Bean
    ClientRegistrationRepository clientRegistrationRepository(SocialLoginProperties props) {
        List<ClientRegistration> clients = new ArrayList<>();
        if (props.google().configured()) {
            clients.add(client(CommonOAuth2Provider.GOOGLE.getBuilder("google"), props.google(), props, "openid", "email", "profile"));
        }
        if (props.github().configured()) {
            clients.add(client(CommonOAuth2Provider.GITHUB.getBuilder("github"), props.github(), props, "read:user", "user:email"));
        }
        return new InMemoryClientRegistrationRepository(clients);
    }

    private static ClientRegistration client(ClientRegistration.Builder builder, SocialLoginProperties.Client client,
                                             SocialLoginProperties props, String... scopes) {
        return builder.clientId(client.clientId().strip()).clientSecret(client.clientSecret().strip())
                .redirectUri(props.redirectUri()).scope(scopes).build();
    }

    /** Ordered before the main API chain, and only for the OAuth redirect URLs. */
    @Bean
    @Order(1)
    SecurityFilterChain socialLoginChain(HttpSecurity http, AuthService authService, JwtProperties jwt,
                                         GitHubUserService gitHubUsers) throws Exception {
        http
                .securityMatcher("/oauth2/**", "/login/oauth2/**")
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                // Nothing to remember after the redirect: our own tokens take over.
                .securityContext(c -> c.securityContextRepository(new RequestAttributeSecurityContextRepository()))
                .oauth2Login(o -> o
                        .userInfoEndpoint(u -> u.userService(gitHubUsers)) // Google goes through the OpenID Connect service
                        .successHandler(onLogin(authService, jwt))
                        .failureHandler((request, response, ex) -> {
                            log.warn("Social sign-in failed: {}", ex.getMessage());
                            finish(request, response, "/login?error=" + (request.getRequestURI().endsWith("/github") ? "github" : "google"));
                        }));
        return http.build();
    }

    static AuthenticationSuccessHandler onLogin(AuthService authService, JwtProperties jwt) {
        return (HttpServletRequest request, HttpServletResponse response, Authentication authentication) -> {
            try {
                AuthService.Session session = authentication.getPrincipal() instanceof OidcUser google
                        ? authService.loginWithGoogle(google.getSubject(), google.getEmail(),
                                Boolean.TRUE.equals(google.getEmailVerified()), google.getFullName())
                        : gitHubLogin(authService, (OAuth2User) authentication.getPrincipal());
                response.addHeader(HttpHeaders.SET_COOKIE, AuthController.refreshCookie(jwt, session.refreshToken(),
                        jwt.refreshTokenTtl().toSeconds()).toString());
                finish(request, response, "/");
            } catch (ApiException e) {
                finish(request, response, "/login?error=" + (e.getMessage().contains("disabled") ? "disabled" : "unverified"));
            }
        };
    }

    private static AuthService.Session gitHubLogin(AuthService authService, OAuth2User user) {
        String email = user.getAttribute(GitHubUserService.VERIFIED_EMAIL);
        String name = user.getAttribute("name");
        String login = user.getAttribute("login");
        return authService.loginWithGitHub(user.getName(), email, email != null, name == null || name.isBlank() ? login : name);
    }

    private static void finish(HttpServletRequest request, HttpServletResponse response, String target) throws IOException {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        response.sendRedirect(target);
    }
}
