package com.backendprinciple.playground.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.AbstractIntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
class PasswordResetIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    MockMvc mvc;

    @MockitoBean
    ResetMailer mailer;

    @Test
    void forgotPasswordEmailsAOneTimeLinkThatSetsANewPassword() throws Exception {
        String email = "reset-" + UUID.randomUUID() + "@example.com";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"old-password\",\"displayName\":\"Riya\"}".formatted(email)))
                .andExpect(status().isCreated());

        mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\"}".formatted(email.toUpperCase()))).andExpect(status().isNoContent());
        ArgumentCaptor<String> link = ArgumentCaptor.forClass(String.class);
        verify(mailer).sendResetLink(eq(email), eq("Riya"), link.capture());
        assertThat(link.getValue()).contains("/reset-password?token=");
        String token = link.getValue().substring(link.getValue().indexOf("token=") + 6);

        String reset = "{\"token\":\"%s\",\"password\":\"new-password\"}".formatted(token);
        mvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content(reset))
                .andExpect(status().isNoContent());
        // The link works only once.
        mvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON).content(reset))
                .andExpect(status().isBadRequest());

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"old-password\"}".formatted(email))).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"new-password\"}".formatted(email))).andExpect(status().isOk());
    }

    /** The Host header is chosen by the sender: a link built from it would hand the token to their server. */
    @Test
    void aForgedHostHeaderNeverEndsUpInTheEmail() throws Exception {
        String email = "host-" + UUID.randomUUID() + "@example.com";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"old-password\",\"displayName\":\"Riya\"}".formatted(email)))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/auth/forgot-password").with(r -> {
            r.setServerName("evil.example");
            return r;
        }).contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"%s\"}".formatted(email)))
                .andExpect(status().isNoContent());
        verify(mailer, never()).sendResetLink(anyString(), anyString(), anyString());
    }

    @Test
    void unknownEmailGetsTheSameAnswerAndNoEmail() throws Exception {
        mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"nobody-%s@example.com\"}".formatted(UUID.randomUUID())))
                .andExpect(status().isNoContent());
        verify(mailer, never()).sendResetLink(anyString(), anyString(), anyString());
        mvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"made-up-token\",\"password\":\"new-password\"}"))
                .andExpect(status().isBadRequest());
    }
}
