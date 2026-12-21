package com.backendprinciple.playground.leetcode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.AbstractIntegrationTest;
import com.backendprinciple.playground.auth.AuthService;
import com.backendprinciple.playground.common.error.ApiException;
import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import org.assertj.core.api.Assertions;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.ObjectMapper;

/** The LeetCode card and the profile picture, against a stand-in for leetcode.com that answers in its format. */
@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
@Import(LeetCodeIntegrationTest.FakeLeetCode.class)
class LeetCodeIntegrationTest extends AbstractIntegrationTest {

    private static final List<String> asked = new CopyOnWriteArrayList<>();
    private static HttpServer server;
    private static volatile int status = 200;

    @TestConfiguration
    static class FakeLeetCode {
        @Bean
        @Primary
        LeetCodeClient fakeLeetCodeClient(ObjectMapper json, Clock clock) throws Exception {
            server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
            server.createContext("/graphql", exchange -> {
                String question = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                asked.add(question);
                byte[] body = answer(question).getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(status, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
            return new LeetCodeClient(URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/graphql"), json, clock);
        }

        private static String answer(String question) {
            String counts = "\"submitStatsGlobal\":{\"acSubmissionNum\":[{\"difficulty\":\"All\",\"count\":7},{\"difficulty\":\"Easy\",\"count\":4},"
                    + "{\"difficulty\":\"Medium\",\"count\":2},{\"difficulty\":\"Hard\",\"count\":1}]}";
            if (question.contains("\"Asha_1\"") || question.contains("\"asha_1\"")) {
                return "{\"data\":{\"profile\":{\"username\":\"Asha_1\"," + counts + "},\"calendar\":{"
                        + "\"now\":{\"streak\":3,\"totalActiveDays\":2,\"submissionCalendar\":\"{\\\"1767398400\\\": 3, \\\"1767484800\\\": 2}\"},"
                        + "\"before\":{\"submissionCalendar\":\"{\\\"1735689600\\\": 5}\"}},"
                        + "\"recent\":[{\"title\":\"Two Sum\",\"titleSlug\":\"two-sum\",\"timestamp\":\"1767398460\"}]}}";
            }
            if (question.contains("\"hidden\"")) {
                return "{\"errors\":[{\"message\":\"no permission to check the calendar.\"}],"
                        + "\"data\":{\"profile\":{\"username\":\"hidden\"," + counts + "},\"calendar\":null,\"recent\":[]}}";
            }
            return "{\"errors\":[{\"message\":\"That user does not exist.\"}],\"data\":{\"profile\":null,\"calendar\":null,\"recent\":null}}";
        }
    }

    @Autowired
    MockMvc mvc;
    @Autowired
    AuthService auth;
    @Autowired
    LeetCodeClient client;

    @BeforeEach
    void reset() {
        status = 200;
        asked.clear();
    }

    @AfterAll
    static void stop() {
        server.stop(0);
    }

    private String person() {
        return auth.register("p-" + UUID.randomUUID() + "@example.com", "password123", "Asha").accessToken();
    }

    private ResultActions call(String token, HttpMethod method, String path, String body) throws Exception {
        var request = request(method, path).header("Authorization", "Bearer " + token);
        return mvc.perform(body == null ? request : request.contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void aProfileIsLinkedByNameOrAddressAndShowsEveryDay() throws Exception {
        String me = person();
        call(me, HttpMethod.GET, "/api/me/leetcode", null).andExpect(status().isNoContent());

        call(me, HttpMethod.PUT, "/api/me/leetcode", "{\"username\":\" https://leetcode.com/u/asha_1/ \"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.username").value("Asha_1"));
        call(me, HttpMethod.GET, "/api/me/leetcode", null).andExpect(status().isOk())
                .andExpect(jsonPath("$.solved").value(7)).andExpect(jsonPath("$.hard").value(1)).andExpect(jsonPath("$.streak").value(3))
                .andExpect(jsonPath("$.days['2026-01-03']").value(3)).andExpect(jsonPath("$.days['2025-01-01']").value(5))
                .andExpect(jsonPath("$.recent[0].slug").value("two-sum"));
        assertThat(asked).hasSize(1); // the second read came from memory

        call(me, HttpMethod.DELETE, "/api/me/leetcode", null).andExpect(status().isNoContent());
        call(me, HttpMethod.GET, "/api/me/leetcode", null).andExpect(status().isNoContent());
    }

    @Test
    void aHiddenCalendarStillShowsWhatWasSolved() throws Exception {
        call(person(), HttpMethod.PUT, "/api/me/leetcode", "{\"username\":\"hidden\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.solved").value(7)).andExpect(jsonPath("$.days").isEmpty()).andExpect(jsonPath("$.streak").isEmpty());
    }

    @Test
    void unknownNamesAndOddTextAreRefusedAndNothingIsSaved() throws Exception {
        String me = person();
        call(me, HttpMethod.PUT, "/api/me/leetcode", "{\"username\":\"nobody-here\"}").andExpect(status().isNotFound());
        asked.clear();
        for (String odd : new String[] {"", "a b", "https://example.com/u/asha", "a\\\"}){x}", "../../x"}) {
            call(me, HttpMethod.PUT, "/api/me/leetcode", "{\"username\":\"" + odd + "\"}").andExpect(status().isBadRequest());
        }
        assertThat(asked).isEmpty();
        call(me, HttpMethod.GET, "/api/me/leetcode", null).andExpect(status().isNoContent());
        mvc.perform(request(HttpMethod.GET, "/api/me/leetcode")).andExpect(status().isUnauthorized());
    }

    @Test
    void whenLeetCodeIsDownTheMessageSaysSo() {
        status = 503;
        Assertions.assertThatThrownBy(() -> client.read("asha_1")).isInstanceOf(ApiException.class).hasMessageContaining("not answering");
    }

    @Test
    void theCalendarQuestionCoversLastYearToo() {
        client.read("asha_1");
        assertThat(asked.getFirst()).contains("\"lastYear\":" + (LocalDate.now().getYear() - 1));
    }

    @Test
    void aProfilePictureIsADrawnFaceOrASmallPictureAndNothingElse() throws Exception {
        String me = person();
        String picture = "data:image/webp;base64,UklGRg==";
        call(me, HttpMethod.PUT, "/api/me/avatar", "{\"avatar\":\"" + picture + "\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.avatar").value(picture));
        call(me, HttpMethod.PUT, "/api/me/avatar", "{\"avatar\":\"face:42\"}").andExpect(jsonPath("$.avatar").value("face:42"));
        for (String bad : new String[] {"https://example.com/track.png", "data:image/svg+xml;base64,PHN2Zz4=", "data:text/html;base64,PGI+", "face:",
                "data:image/png;base64," + "A".repeat(100_001)}) {
            call(me, HttpMethod.PUT, "/api/me/avatar", "{\"avatar\":\"" + bad + "\"}").andExpect(status().isBadRequest());
        }
        call(me, HttpMethod.GET, "/api/me", null).andExpect(jsonPath("$.avatar").value("face:42"));
        call(me, HttpMethod.PUT, "/api/me/avatar", "{\"avatar\":null}").andExpect(jsonPath("$.avatar").isEmpty());
        call(me, HttpMethod.GET, "/api/lab/limits", null).andExpect(jsonPath("$.maxUploadBytes").value(100 * 1024 * 1024));
    }
}
