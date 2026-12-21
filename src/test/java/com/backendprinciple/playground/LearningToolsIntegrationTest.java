package com.backendprinciple.playground;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.activity.ActivityService;
import com.backendprinciple.playground.auth.AuthService;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Planner, sharing, search, comparing and the activity log, through the real API and database. */
@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
@TestPropertySource(properties = "app.admin.email=boss@example.com")
class LearningToolsIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Autowired
    AuthService auth;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    ActivityService activity;

    private String register(String name) throws Exception {
        return body(call(null, HttpMethod.POST, "/api/auth/register", """
                {"email":"%s-%s@example.com","password":"password123","displayName":"%s"}""".formatted(name, UUID.randomUUID(), name))
                .andExpect(status().isCreated())).get("accessToken").asString();
    }

    private ResultActions call(String token, HttpMethod method, String path, String content) throws Exception {
        var req = request(method, path);
        if (token != null) {
            req.header("Authorization", "Bearer " + token);
        }
        return mvc.perform(content == null ? req : req.contentType(MediaType.APPLICATION_JSON).content(content));
    }

    private ResultActions get(String token, String path) throws Exception {
        return call(token, HttpMethod.GET, path, null);
    }

    private JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String upload(String token, String name, String... pathsAndContents) throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
            for (int i = 0; i < pathsAndContents.length; i += 2) {
                zip.putNextEntry(new ZipEntry("app/" + pathsAndContents[i]));
                zip.write(pathsAndContents[i + 1].getBytes(StandardCharsets.UTF_8));
            }
        }
        return body(mvc.perform(multipart("/api/lab/projects").file(new MockMultipartFile("file", "app.zip", "application/zip", bytes.toByteArray()))
                .param("name", name).header("Authorization", "Bearer " + token)).andExpect(status().isCreated()))
                .get("project").get("id").asString();
    }

    // ---- planner ----------------------------------------------------------------------------------

    @Test
    void plannerTasksHaveTimesAndSubtasksAndBelongToOnePerson() throws Exception {
        String me = register("asha");
        String other = register("ravi");
        JsonNode task = body(call(me, HttpMethod.POST, "/api/planner", """
                {"title":" Two Sum ","dueDate":"2026-05-04","dueTime":"18:30","link":"/dry-run/two-sum",
                 "subtasks":[{"title":"read"},{"title":"solve","done":true}]}""").andExpect(status().isCreated()));
        String url = "/api/planner/" + task.get("id").asLong();
        assertThat(task.get("title").asString()).isEqualTo("Two Sum");
        assertThat(task.get("dueTime").asString()).startsWith("18:30");
        assertThat(task.get("subtasks")).hasSize(2);

        // Unfinished tasks from earlier days stay visible until they are done.
        get(me, "/api/planner?from=2026-05-10&to=2026-05-10").andExpect(jsonPath("$.length()").value(1));
        call(me, HttpMethod.PUT, url + "/done", "{\"done\":true}").andExpect(jsonPath("$.doneAt").exists());
        get(me, "/api/planner?from=2026-05-10&to=2026-05-10").andExpect(jsonPath("$.length()").value(0));
        get(me, "/api/planner?from=2026-05-01&to=2026-05-07").andExpect(jsonPath("$.length()").value(1));

        call(me, HttpMethod.PUT, url, "{\"title\":\"3Sum\",\"dueDate\":\"2026-05-05\",\"subtasks\":[{\"title\":\"sort first\"}]}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.subtasks.length()").value(1)).andExpect(jsonPath("$.dueTime").doesNotExist());

        get(other, "/api/planner?from=2026-05-01&to=2026-05-07").andExpect(jsonPath("$.length()").value(0));
        call(other, HttpMethod.PUT, url + "/done", "{\"done\":false}").andExpect(status().isNotFound());
        call(other, HttpMethod.DELETE, url, null).andExpect(status().isNotFound());
        call(me, HttpMethod.DELETE, url, null).andExpect(status().isNoContent());
        get(me, "/api/planner?from=2026-05-01&to=2026-05-07").andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void plannerRefusesDangerousLinksAndHugeRanges() throws Exception {
        String me = register("asha");
        for (String link : new String[] {"javascript:alert(1)", "//evil.example", "data:text/html,x"}) {
            call(me, HttpMethod.POST, "/api/planner", "{\"title\":\"x\",\"dueDate\":\"2026-05-04\",\"link\":\"%s\"}".formatted(link))
                    .andExpect(status().isBadRequest());
        }
        call(me, HttpMethod.POST, "/api/planner", "{\"title\":\" \",\"dueDate\":\"2026-05-04\"}").andExpect(status().isBadRequest());
        get(me, "/api/planner?from=2020-01-01&to=2026-01-01").andExpect(status().isBadRequest());
        get(null, "/api/planner?from=2026-05-01&to=2026-05-07").andExpect(status().isUnauthorized());
    }

    // ---- sharing ----------------------------------------------------------------------------------

    @Test
    void aFriendWithTheLinkCanReadButNotChangeAndLosesAccessWhenSharingStops() throws Exception {
        String owner = register("asha");
        String friend = register("ravi");
        String stranger = register("meera");
        String id = upload(owner, "My shop", "src/App.tsx", "export default function App() { return <p>Hi</p> }\n");
        String project = "/api/lab/projects/" + id;

        get(friend, project).andExpect(status().isNotFound());
        call(friend, HttpMethod.POST, project + "/share", null).andExpect(status().isNotFound());
        String token = body(call(owner, HttpMethod.POST, project + "/share", null).andExpect(status().isOk())).get("token").asString();
        assertThat(token).hasSizeGreaterThan(30);
        call(null, HttpMethod.POST, "/api/lab/shared", "{\"token\":\"%s\"}".formatted(token)).andExpect(status().isUnauthorized());
        for (int i = 0; i < 2; i++) { // opening the link twice is fine
            call(friend, HttpMethod.POST, "/api/lab/shared", "{\"token\":\"%s\"}".formatted(token))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.projectId").value(id));
        }

        JsonNode seen = body(get(friend, project).andExpect(status().isOk()));
        assertThat(seen.get("project").get("owned").asBoolean()).isFalse();
        assertThat(seen.get("project").get("sharedBy").asString()).isEqualTo("asha");
        get(friend, project + "/insights").andExpect(status().isOk());
        assertThat(body(get(friend, "/api/lab/projects")).toString()).contains(id);
        assertThat(body(get(owner, project + "/share")).get("readers").toString()).isEqualTo("[\"ravi\"]");

        // Reading only: no deleting, no share settings - and nobody without the link gets in.
        call(friend, HttpMethod.DELETE, project, null).andExpect(status().is4xxClientError());
        get(friend, project + "/share").andExpect(status().isNotFound());
        call(friend, HttpMethod.DELETE, project + "/share", null).andExpect(status().isNotFound());
        get(stranger, project).andExpect(status().isNotFound());
        call(stranger, HttpMethod.POST, "/api/lab/shared", "{\"token\":\"wrong\"}").andExpect(status().isNotFound());

        call(owner, HttpMethod.DELETE, project + "/share", null).andExpect(status().isNoContent());
        get(friend, project).andExpect(status().isNotFound());
        get(friend, project + "/search?q=App").andExpect(status().isNotFound());
        call(friend, HttpMethod.POST, "/api/lab/shared", "{\"token\":\"%s\"}".formatted(token)).andExpect(status().isNotFound());
        get(owner, project).andExpect(status().isOk());
    }

    // ---- search and compare -----------------------------------------------------------------------

    @Test
    void searchFindsTextLiterallyAndCompareShowsWhatChanged() throws Exception {
        String me = register("asha");
        String v1 = upload(me, "v1", "README.md", "# app\n", "src/a.ts", "const total = 100\nconst rate = '50%'\n", "src/old.ts", "gone\n", "src/same.ts", "same\n");
        String v2 = upload(me, "v2", "README.md", "# app\n", "src/a.ts", "const total = 200\nconst rate = '50%'\n", "src/new.ts", "one\ntwo\n", "src/same.ts", "same\n");

        JsonNode found = body(mvc.perform(request(HttpMethod.GET, "/api/lab/projects/" + v1 + "/search").param("q", "TOTAL")
                .header("Authorization", "Bearer " + me)).andExpect(status().isOk()));
        assertThat(found.get("matches").asInt()).isEqualTo(1);
        assertThat(found.get("results").get(0).get("matches").get(0).get("line").asInt()).isEqualTo(1);
        // % and _ are ordinary characters, not wildcards.
        assertThat(body(mvc.perform(request(HttpMethod.GET, "/api/lab/projects/" + v1 + "/search").param("q", "0%")
                .header("Authorization", "Bearer " + me))).get("matches").asInt()).isEqualTo(1);
        assertThat(body(mvc.perform(request(HttpMethod.GET, "/api/lab/projects/" + v1 + "/search").param("q", "t_t")
                .header("Authorization", "Bearer " + me))).get("matches").asInt()).isZero();

        JsonNode c = body(get(me, "/api/lab/projects/" + v1 + "/compare/" + v2).andExpect(status().isOk()));
        assertThat(c.get("same").asInt()).isEqualTo(2);
        assertThat(c.get("changes")).extracting(x -> x.get("path").asString() + " " + x.get("change").asString())
                .containsExactly("src/a.ts CHANGED", "src/new.ts ADDED", "src/old.ts REMOVED");
        get(me, "/api/lab/projects/" + v1 + "/compare/" + v2 + "/file?path=src/a.ts")
                .andExpect(jsonPath("$.lines.length()").value(3)).andExpect(jsonPath("$.lines[0].type").value("REMOVED"));
        get(register("ravi"), "/api/lab/projects/" + v1 + "/compare/" + v2).andExpect(status().isNotFound());
        call(me, HttpMethod.POST, "/api/lab/projects/github", "{\"url\":\"http://127.0.0.1/a/b\"}").andExpect(status().isBadRequest());
    }

    // ---- activity ---------------------------------------------------------------------------------

    @Test
    void activityIsLoggedWithoutPrivateDetailsAndOnlyAdminsSeeOthers() throws Exception {
        String me = register("asha");
        for (String path : new String[] {"/playground", "/playground", "/dry-run/two-sum", "/roadmap", "/playground/shared/secret-token", "/x?note=private"}) {
            call(me, HttpMethod.POST, "/api/activity", "{\"path\":\"%s\"}".formatted(path)).andExpect(status().isNoContent());
        }
        JsonNode mine = body(get(me, "/api/activity").andExpect(status().isOk()));
        assertThat(mine).hasSize(2); // the repeated visit and the unknown addresses are not stored
        assertThat(mine.toString()).doesNotContain("secret-token").doesNotContain("private");

        activity.purgeOldVisits(); // the nightly clean-up statement is valid SQL
        get(me, "/api/admin/activity").andExpect(status().isForbidden());
        String admin = auth.loginWithGoogle("google-boss", "boss@example.com", true, "Boss").accessToken();
        JsonNode board = body(get(admin, "/api/admin/activity?tz=Asia/Kolkata").andExpect(status().isOk()));
        assertThat(board.get("activePerDay")).hasSize(14);
        assertThat(board.get("activePerDay").get(13).get("people").asInt()).isPositive();
        get(admin, "/api/admin/stats").andExpect(jsonPath("$.activeLearnersLast7Days").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));
        String myId = body(get(me, "/api/me")).get("id").asString();
        get(admin, "/api/admin/users/" + myId + "/activity").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
        get(me, "/api/admin/users/" + myId + "/activity").andExpect(status().isForbidden());
    }
}
