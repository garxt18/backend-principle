package com.backendprinciple.playground.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.AbstractIntegrationTest;
import com.backendprinciple.playground.common.error.ApiException;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
@TestPropertySource(properties = {
        "app.social-login.google.client-id=test-client-id.apps.googleusercontent.com",
        "app.social-login.google.client-secret=test-secret",
        "app.social-login.github.client-id=github-client",
        "app.social-login.github.client-secret=github-secret",
        "app.social-login.public-url=https://learn.example.com/"
})
class SocialLoginIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    AuthService authService;
    @Autowired
    JwtProperties jwt;
    @Autowired
    ObjectMapper json;

    private static String email(String name) {
        return name + "-" + UUID.randomUUID() + "@gmail.com";
    }

    @Test
    void theLoginPageIsToldGoogleIsAvailableAndTheButtonStartsTheOAuthFlow() throws Exception {
        mvc.perform(get("/api/auth/providers")).andExpect(jsonPath("$.google").value(true));

        String location = mvc.perform(get("/oauth2/authorization/google"))
                .andExpect(status().is3xxRedirection())
                .andReturn().getResponse().getRedirectedUrl();
        assertThat(location)
                .startsWith("https://accounts.google.com/o/oauth2/v2/auth")
                .contains("client_id=test-client-id.apps.googleusercontent.com")
                .contains("redirect_uri=https://learn.example.com/login/oauth2/code/google")
                .contains("scope=openid%20email%20profile")
                .contains("state=");
    }

    @Test
    void successfulGoogleLoginSetsOurRefreshCookieAndOpensTheHomePage() throws Exception {
        String email = email("asha");
        OidcIdToken idToken = new OidcIdToken("id-token", Instant.now(), Instant.now().plusSeconds(60), Map.of(
                "sub", "google-" + UUID.randomUUID(), "email", email, "email_verified", true, "name", "Asha Rao"));
        var user = new DefaultOidcUser(List.of(), idToken);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/login/oauth2/code/google");
        MockHttpServletResponse response = new MockHttpServletResponse();

        SocialLoginConfig.onLogin(authService, jwt)
                .onAuthenticationSuccess(request, response, new OAuth2AuthenticationToken(user, List.of(), "google"));

        assertThat(response.getRedirectedUrl()).isEqualTo("/");
        Cookie refresh = response.getCookie("pg_refresh");
        assertThat(refresh).isNotNull();
        assertThat(refresh.isHttpOnly()).isTrue();

        // The React app then refreshes as after any login.
        var body = json.readTree(mvc.perform(post("/api/auth/refresh").cookie(refresh))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertThat(body.get("user").get("email").asText()).isEqualTo(email);
        assertThat(body.get("user").get("displayName").asText()).isEqualTo("Asha Rao");
        assertThat(body.get("user").get("googleLinked").asBoolean()).isTrue();
        assertThat(body.get("user").get("hasPassword").asBoolean()).isFalse();
    }

    @Test
    void googleOnlyAccountsCanSetAPasswordLater() throws Exception {
        String email = email("ravi");
        AuthService.Session s = authService.loginWithGoogle("sub-" + UUID.randomUUID(), email, true, "Ravi");

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"anything1\"}".formatted(email)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("Continue with Google")));

        mvc.perform(put("/api/me/password").header("Authorization", "Bearer " + s.accessToken())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"newPassword\":\"new-password-1\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"new-password-1\"}".formatted(email)))
                .andExpect(status().isOk());
    }

    @Test
    void theSameGoogleAccountAlwaysReturnsToTheSameUser() {
        String sub = "sub-" + UUID.randomUUID();
        AuthService.Session first = authService.loginWithGoogle(sub, email("meera"), true, "Meera");
        // Even if the Gmail address changes, the stable "sub" finds the same account.
        AuthService.Session again = authService.loginWithGoogle(sub, email("meera-new"), true, "Meera");
        assertThat(again.user().id()).isEqualTo(first.user().id());
    }

    @Test
    void linkingAnExistingPasswordAccountLocksOutWhoeverRegisteredTheEmailFirst() throws Exception {
        String email = email("tara");
        var registered = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"password123\",\"displayName\":\"Tara\"}".formatted(email)))
                .andExpect(status().isCreated()).andReturn().getResponse();
        Cookie oldSession = registered.getCookie("pg_refresh");
        String userId = json.readTree(registered.getContentAsString()).get("user").get("id").asText();

        AuthService.Session google = authService.loginWithGoogle("sub-" + UUID.randomUUID(), email.toUpperCase(), true, "Tara G");

        assertThat(google.user().id().toString()).isEqualTo(userId);    // same account, progress kept
        mvc.perform(post("/api/auth/refresh").cookie(oldSession)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"password123\"}".formatted(email)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void gitHubHasItsOwnButtonAndAsksForTheEmailAddress() throws Exception {
        mvc.perform(get("/api/auth/providers")).andExpect(jsonPath("$.github").value(true));
        String location = mvc.perform(get("/oauth2/authorization/github"))
                .andExpect(status().is3xxRedirection()).andReturn().getResponse().getRedirectedUrl();
        assertThat(location).startsWith("https://github.com/login/oauth/authorize").contains("client_id=github-client")
                .contains("redirect_uri=https://learn.example.com/login/oauth2/code/github").contains("user:email").contains("state=");
    }

    private MockHttpServletResponse gitHubAnswers(Map<String, Object> attributes) throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        SocialLoginConfig.onLogin(authService, jwt).onAuthenticationSuccess(new MockHttpServletRequest("GET", "/login/oauth2/code/github"),
                response, new OAuth2AuthenticationToken(new DefaultOAuth2User(List.of(), attributes, "id"), List.of(), "github"));
        return response;
    }

    @Test
    void gitHubSignsInWithItsVerifiedAddressOnly() throws Exception {
        String email = email("dev");
        int id = (int) (System.nanoTime() % 1_000_000_000);
        MockHttpServletResponse ok = gitHubAnswers(Map.of("id", id, "login", "octo-dev", GitHubUserService.VERIFIED_EMAIL, email));
        assertThat(ok.getRedirectedUrl()).isEqualTo("/");
        var user = json.readTree(mvc.perform(post("/api/auth/refresh").cookie(ok.getCookie("pg_refresh")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("user");
        assertThat(user.get("email").asString()).isEqualTo(email);
        assertThat(user.get("displayName").asString()).isEqualTo("octo-dev"); // no real name on GitHub: the username
        assertThat(user.get("githubLinked").asBoolean()).isTrue();

        // The public profile address is not proof of anything.
        MockHttpServletResponse unproven = gitHubAnswers(Map.of("id", id + 1, "login", "x", "email", email));
        assertThat(unproven.getRedirectedUrl()).isEqualTo("/login?error=unverified");
        assertThat(unproven.getCookie("pg_refresh")).isNull();
    }

    @Test
    void googleAndGitHubWithTheSameAddressAreOneAccountAndKeepItsPassword() throws Exception {
        String email = email("both");
        AuthService.Session google = authService.loginWithGoogle("sub-" + UUID.randomUUID(), email, true, "Both");
        mvc.perform(put("/api/me/password").header("Authorization", "Bearer " + google.accessToken())
                .contentType(MediaType.APPLICATION_JSON).content("{\"newPassword\":\"new-password-1\"}")).andExpect(status().isNoContent());
        AuthService.Session gitHub = authService.loginWithGitHub("gh-" + UUID.randomUUID(), email, true, "Both");
        assertThat(gitHub.user().id()).isEqualTo(google.user().id());
        assertThat(gitHub.user().googleLinked()).isTrue();
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"new-password-1\"}".formatted(email))).andExpect(status().isOk());
    }

    @Test
    void unverifiedGoogleEmailsAreRejected() {
        assertThatThrownBy(() -> authService.loginWithGoogle("sub-" + UUID.randomUUID(), email("x"), false, "X"))
                .isInstanceOf(ApiException.class);
    }
}
