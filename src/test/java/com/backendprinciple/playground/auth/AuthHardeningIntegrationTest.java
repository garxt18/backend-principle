package com.backendprinciple.playground.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.AbstractIntegrationTest;
import com.jayway.jsonpath.JsonPath;
import java.net.URI;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** Odd input must get a clean 4xx answer, never a 500 and never a way around a check. */
@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
class AuthHardeningIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    MockMvc mvc;

    private ResultActions register(String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\",\"displayName\":\"Asha\"}".formatted(email, password)));
    }

    private static String email() {
        return "hard-" + UUID.randomUUID() + "@example.com";
    }

    /** Why RateLimitFilter must look at the decoded path: Spring routes "/%61pi" exactly like "/api". */
    @Test
    void percentEncodedPathsReachTheSameController() throws Exception {
        mvc.perform(post(URI.create("/%61pi/auth/login")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@example.com\",\"password\":\"whatever1\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Invalid email or password"));
    }

    /** BCrypt reads at most 72 bytes; a longer password is refused up front instead of failing inside the encoder. */
    @Test
    void passwordsLongerThanBcryptCanHashAreAValidationError() throws Exception {
        register(email(), "x".repeat(73)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").isNotEmpty());
        register(email(), "क".repeat(25)).andExpect(status().isBadRequest()); // 25 letters, 75 bytes
        String ok = email();
        register(ok, "x".repeat(72)).andExpect(status().isCreated());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(ok, "y".repeat(100))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void aNameOfOnlySpacesIsRejected() throws Exception {
        String token = JsonPath.read(register(email(), "password123").andReturn().getResponse().getContentAsString(), "$.accessToken");
        mvc.perform(patch("/api/me").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"displayName\":\"     \"}")).andExpect(status().isBadRequest());
        mvc.perform(patch("/api/me").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"displayName\":\"  Asha Rao \"}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Asha Rao"));
    }
}
