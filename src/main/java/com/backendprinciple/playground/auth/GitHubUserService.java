package com.backendprinciple.playground.auth;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * GitHub's profile answer has the public email, which may be missing and is never marked as verified. Accounts here are
 * matched by email, so only an address GitHub has verified may be used: {@code /user/emails} says which one that is.
 */
@Component
public class GitHubUserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    static final String VERIFIED_EMAIL = "verified_email";

    private final OAuth2UserService<OAuth2UserRequest, OAuth2User> profile = new DefaultOAuth2UserService();
    private final RestClient api;

    @Autowired
    public GitHubUserService() {
        this("https://api.github.com");
    }

    GitHubUserService(String apiUrl) {
        var http = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        http.setReadTimeout(Duration.ofSeconds(10));
        this.api = RestClient.builder().baseUrl(apiUrl).requestFactory(http).build();
    }

    record Email(String email, boolean primary, boolean verified) {
    }

    @Override
    public OAuth2User loadUser(OAuth2UserRequest request) {
        OAuth2User user = profile.loadUser(request);
        Map<String, Object> attributes = new HashMap<>(user.getAttributes());
        attributes.remove(VERIFIED_EMAIL);
        String email = verifiedEmail(request.getAccessToken().getTokenValue());
        if (email != null) {
            attributes.put(VERIFIED_EMAIL, email);
        }
        return new DefaultOAuth2User(user.getAuthorities(), attributes, "id");
    }

    /** The primary address, if GitHub has verified it; null otherwise. */
    String verifiedEmail(String token) {
        try {
            List<Email> emails = api.get().uri("/user/emails").accept(MediaType.APPLICATION_JSON)
                    .headers(h -> h.setBearerAuth(token)).retrieve().body(new ParameterizedTypeReference<>() {
                    });
            return emails == null ? null : emails.stream().filter(e -> e.primary() && e.verified()).map(Email::email).findFirst().orElse(null);
        } catch (RestClientException e) {
            throw new OAuth2AuthenticationException(new OAuth2Error("github_email", "GitHub did not send the email address", null), e);
        }
    }
}
