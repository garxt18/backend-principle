package com.backendprinciple.playground.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.AbstractIntegrationTest;
import com.backendprinciple.playground.auth.AuthService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * APP_ADMIN_EMAIL becomes an admin only when its owner proves it (Google, or APP_ADMIN_PASSWORD on the server).
 * Typing the address into the sign-up form proves nothing, because this app does not verify emails.
 */
@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
@TestPropertySource(properties = "app.admin.email=Owner.Admin@Example.com")
class AdminEmailIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    AuthService auth;

    private ResultActions register(String email) throws Exception {
        return mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"password123\",\"displayName\":\"Someone\"}".formatted(email)));
    }

    @Test
    void nobodyBecomesAdminByTypingTheAdminEmailIntoTheSignUpForm() throws Exception {
        register("owner.admin@example.com").andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("reserved_email"));
        register("friend@example.com").andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("USER"));

        // Google has verified that this person owns the address.
        var session = auth.loginWithGoogle("google-owner", "Owner.Admin@example.com", true, "Owner");
        assertThat(session.user().role()).isEqualTo(Role.ADMIN);
    }
}
