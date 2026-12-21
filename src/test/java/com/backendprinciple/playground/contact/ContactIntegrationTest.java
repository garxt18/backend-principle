package com.backendprinciple.playground.contact;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.AbstractIntegrationTest;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.ObjectMapper;

/** The contact section: details of the owner, messages from visitors, and who may see them. */
@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
@TestPropertySource(properties = {"app.admin.email=owner@example.com", "app.admin.password=owner-password-123"})
class ContactIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Autowired
    JdbcClient jdbc;

    private static int nextAddress = 1;

    @BeforeEach
    void empty() {
        jdbc.sql("DELETE FROM contact_messages").update();
        jdbc.sql("DELETE FROM contact_profile").update();
    }

    private ResultActions call(String token, String ip, HttpMethod method, String path, String content) throws Exception {
        var req = request(method, path).with(r -> {
            r.setRemoteAddr(ip);
            return r;
        });
        if (token != null) {
            req.header("Authorization", "Bearer " + token);
        }
        return mvc.perform(content == null ? req : req.contentType(MediaType.APPLICATION_JSON).content(content));
    }

    private ResultActions call(String token, HttpMethod method, String path, String content) throws Exception {
        return call(token, "10.1.0." + nextAddress++, method, path, content);
    }

    private String token(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString()).get("accessToken").asString();
    }

    private String owner() throws Exception {
        return token(call(null, HttpMethod.POST, "/api/auth/login",
                "{\"email\":\"owner@example.com\",\"password\":\"owner-password-123\"}").andExpect(status().isOk()));
    }

    private static String message(String name, String email, String text) {
        return "{\"name\":\"%s\",\"email\":\"%s\",\"message\":\"%s\"}".formatted(name, email, text);
    }

    private int stored() {
        return jdbc.sql("SELECT count(*) FROM contact_messages").query(Integer.class).single();
    }

    @Test
    void theOwnerFillsInTheirDetailsAndEverybodyCanReadThem() throws Exception {
        call(null, HttpMethod.GET, "/api/contact", null).andExpect(status().isOk()).andExpect(jsonPath("$.name").value(nullValue()));
        String owner = owner();
        call(owner, HttpMethod.PUT, "/api/admin/contact", """
                {"name":" Asha ","about":"Writes backends","email":"","github":"https://github.com/asha"}""")
                .andExpect(status().isOk());
        call(owner, HttpMethod.PUT, "/api/admin/contact", """
                {"name":"Asha R","about":"Writes backends","github":"https://github.com/asha"}""").andExpect(status().isOk());
        call(null, HttpMethod.GET, "/api/contact", null).andExpect(jsonPath("$.name").value("Asha R"))
                .andExpect(jsonPath("$.github").value("https://github.com/asha")).andExpect(jsonPath("$.email").value(nullValue()));
        call(owner, HttpMethod.PUT, "/api/admin/contact", "{\"website\":\"javascript:alert(1)\"}").andExpect(status().isBadRequest());
    }

    @Test
    void aVisitorWithoutAnAccountCanWriteAndOnlyTheOwnerReadsIt() throws Exception {
        call(null, HttpMethod.POST, "/api/contact/messages", message("Ravi", "ravi@example.com", "Nice site"))
                .andExpect(status().isNoContent());
        String friend = token(call(null, HttpMethod.POST, "/api/auth/register", """
                {"email":"%s@example.com","password":"password123","displayName":"Friend"}""".formatted(UUID.randomUUID())));
        for (String path : new String[] {"/api/admin/messages", "/api/admin/contact"}) {
            call(null, path.endsWith("contact") ? HttpMethod.PUT : HttpMethod.GET, path, "{}").andExpect(status().isUnauthorized());
            call(friend, path.endsWith("contact") ? HttpMethod.PUT : HttpMethod.GET, path, "{}").andExpect(status().isForbidden());
        }
        String owner = owner();
        call(owner, HttpMethod.GET, "/api/admin/messages", null).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].email").value("ravi@example.com")).andExpect(jsonPath("$[0].read").value(false));
        long id = jdbc.sql("SELECT id FROM contact_messages").query(Long.class).single();
        call(owner, HttpMethod.PUT, "/api/admin/messages/" + id + "/read", "{\"read\":true}").andExpect(status().isNoContent());
        call(owner, HttpMethod.GET, "/api/admin/messages", null).andExpect(jsonPath("$[0].read").value(true));
        call(owner, HttpMethod.PUT, "/api/admin/messages/" + id + "/read", "{\"read\":false}").andExpect(status().isNoContent());
        call(owner, HttpMethod.GET, "/api/admin/messages", null).andExpect(jsonPath("$[0].read").value(false));
        call(friend, HttpMethod.DELETE, "/api/admin/messages/" + id, null).andExpect(status().isForbidden());
        call(owner, HttpMethod.DELETE, "/api/admin/messages/" + id, null).andExpect(status().isNoContent());
        call(owner, HttpMethod.DELETE, "/api/admin/messages/" + id, null).andExpect(status().isNotFound());
    }

    @Test
    void emptyMessagesAndRobotsAreNotStored() throws Exception {
        call(null, HttpMethod.POST, "/api/contact/messages", message("Ravi", "not an email", "Hi")).andExpect(status().isBadRequest());
        call(null, HttpMethod.POST, "/api/contact/messages", message("Ravi", "ravi@example.com", "  ")).andExpect(status().isBadRequest());
        // The robot is told that all went well, so it has no reason to try again.
        call(null, HttpMethod.POST, "/api/contact/messages", """
                {"name":"Bot","email":"bot@example.com","message":"Buy","company":"Spam Ltd"}""").andExpect(status().isNoContent());
        assertThat(stored()).isZero();
    }

    @Test
    void oneAddressCanSendOnlyAFewMessagesAnHour() throws Exception {
        for (int i = 0; i < 5; i++) {
            call(null, "10.2.0.1", HttpMethod.POST, "/api/contact/messages", message("Ravi", "ravi@example.com", "Hi")).andExpect(status().isNoContent());
        }
        call(null, "10.2.0.1", HttpMethod.POST, "/api/contact/messages", message("Ravi", "ravi@example.com", "Hi")).andExpect(status().isTooManyRequests());
        call(null, "10.2.0.1", HttpMethod.GET, "/api/contact", null).andExpect(status().isOk());
        assertThat(stored()).isEqualTo(5);
    }
}
