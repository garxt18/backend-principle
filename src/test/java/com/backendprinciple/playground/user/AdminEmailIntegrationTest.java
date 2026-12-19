package com.backendprinciple.playground.user;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.AbstractIntegrationTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

/** Only the address in APP_ADMIN_EMAIL becomes an admin when it signs up; everyone else is a normal user. */
@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
@TestPropertySource(properties = "app.admin.email=Owner.Admin@Example.com")
class AdminEmailIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    MockMvc mvc;

    @Test
    void onlyTheConfiguredEmailSignsUpAsAdmin() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"owner.admin@example.com\",\"password\":\"password123\",\"displayName\":\"Owner\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("ADMIN"));
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"friend@example.com\",\"password\":\"password123\",\"displayName\":\"Friend\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("USER"));
    }
}
