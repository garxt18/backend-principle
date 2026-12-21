package com.backendprinciple.playground.lab;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.backendprinciple.playground.AbstractIntegrationTest;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** AI explanations: switched on by a key, cached by content, limited per user per day. The AI itself is faked. */
@EnabledIf("com.backendprinciple.playground.AbstractIntegrationTest#databaseAvailable")
@TestPropertySource(properties = {"app.lab.ai.anthropic-key=test-key", "app.lab.ai.daily-limit=2"})
class LabAiIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @MockitoBean
    LabAiClient client;

    private String register() throws Exception {
        MvcResult res = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ai-" + UUID.randomUUID() + "@example.com\",\"password\":\"password123\",\"displayName\":\"Ai\"}"))
                .andExpect(status().isCreated()).andReturn();
        return "Bearer " + body(res).get("accessToken").asText();
    }

    private JsonNode body(MvcResult res) throws Exception {
        return json.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String nextFile(String bearer, String path) throws Exception {
        JsonNode projects = body(mvc.perform(get("/api/lab/projects").header("Authorization", bearer)).andReturn());
        String projectId = projects.valueStream().filter(p -> p.get("stack").asText().equals("NEXTJS"))
                .findFirst().orElseThrow().get("id").asText();
        JsonNode detail = body(mvc.perform(get("/api/lab/projects/" + projectId).header("Authorization", bearer)).andReturn());
        return detail.get("files").valueStream().filter(f -> f.get("path").asText().equals(path))
                .findFirst().orElseThrow().get("id").asText();
    }

    @Test
    void explanationsAreCachedAndLimitedPerDay() throws Exception {
        when(client.ask(anyString(), anyString())).thenReturn(new LabAiClient.Answer("## listTasks()\n- Reads tasks.", false, false));
        String me = register();
        String tasks = nextFile(me, "lib/tasks.ts");

        mvc.perform(get("/api/lab/ai/status").header("Authorization", me))
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.provider").value("anthropic"))
                .andExpect(jsonPath("$.model").value("claude-opus-5-5"))
                .andExpect(jsonPath("$.usedToday").value(0));

        String code = "export function only() { return " + UUID.randomUUID().hashCode() + " }";
        String req = json.writeValueAsString(java.util.Map.of("code", code));
        mvc.perform(post("/api/lab/files/" + tasks + "/ai-explain").header("Authorization", me)
                        .contentType(MediaType.APPLICATION_JSON).content(req))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cached").value(false))
                .andExpect(jsonPath("$.remainingToday").value(1))
                .andExpect(jsonPath("$.text").value(org.hamcrest.Matchers.containsString("listTasks")));
        // Same code again: served from the cache, the AI is not asked twice and nothing is counted.
        mvc.perform(post("/api/lab/files/" + tasks + "/ai-explain").header("Authorization", me)
                        .contentType(MediaType.APPLICATION_JSON).content(req))
                .andExpect(jsonPath("$.cached").value(true));
        verify(client, times(1)).ask(anyString(), anyString());

        String second = json.writeValueAsString(java.util.Map.of("code", code + "\n// v2"));
        mvc.perform(post("/api/lab/files/" + tasks + "/ai-explain").header("Authorization", me)
                .contentType(MediaType.APPLICATION_JSON).content(second)).andExpect(status().isOk());
        String third = json.writeValueAsString(java.util.Map.of("code", code + "\n// v3"));
        mvc.perform(post("/api/lab/files/" + tasks + "/ai-explain").header("Authorization", me)
                .contentType(MediaType.APPLICATION_JSON).content(third)).andExpect(status().isTooManyRequests());
        mvc.perform(get("/api/lab/ai/status").header("Authorization", me)).andExpect(jsonPath("$.usedToday").value(2));
    }

    /** The prompt lists the project's other file names, so an answer may only be reused inside the same project. */
    @Test
    void cachedAnswersAreNeverSharedBetweenPrivateProjects() throws Exception {
        when(client.ask(anyString(), anyString())).thenReturn(new LabAiClient.Answer("Uses SecretMergerPlan.java", false, false));
        String code = "class Same { int n = " + UUID.randomUUID().hashCode() + "; }";
        for (String who : java.util.List.of(register(), register())) {
            var out = new java.io.ByteArrayOutputStream();
            try (var zip = new java.util.zip.ZipOutputStream(out)) {
                zip.putNextEntry(new java.util.zip.ZipEntry("src/Same.java"));
                zip.write(code.getBytes(StandardCharsets.UTF_8));
                zip.closeEntry();
                zip.putNextEntry(new java.util.zip.ZipEntry("pom.xml"));
                zip.write("<project/>".getBytes(StandardCharsets.UTF_8));
                zip.closeEntry();
            }
            String project = body(mvc.perform(multipart("/api/lab/projects")
                            .file(new MockMultipartFile("file", "a.zip", "application/zip", out.toByteArray())).param("name", "A")
                            .header("Authorization", who)).andExpect(status().isCreated()).andReturn())
                    .get("project").get("id").asText();
            String file = body(mvc.perform(get("/api/lab/projects/" + project).header("Authorization", who)).andReturn())
                    .get("files").valueStream().filter(f -> f.get("path").asText().endsWith("Same.java"))
                    .findFirst().orElseThrow().get("id").asText();
            mvc.perform(post("/api/lab/files/" + file + "/ai-explain").header("Authorization", who)
                            .contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.cached").value(false));
        }
    }

    @Test
    void aFailedAnswerDoesNotUseUpTheAllowance() throws Exception {
        when(client.ask(anyString(), anyString())).thenReturn(new LabAiClient.Answer("", true, false));
        String me = register();
        String tasks = nextFile(me, "lib/tasks.ts");
        mvc.perform(post("/api/lab/files/" + tasks + "/ai-explain").header("Authorization", me)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"focus\":\"" + UUID.randomUUID() + "\"}"))
                .andExpect(status().isServiceUnavailable());
        mvc.perform(get("/api/lab/ai/status").header("Authorization", me)).andExpect(jsonPath("$.usedToday").value(0));
    }

    @Test
    void symbolsShowWhichFilesUseEachExport() throws Exception {
        String me = register();
        String tasks = nextFile(me, "lib/tasks.ts");
        JsonNode symbols = body(mvc.perform(get("/api/lab/files/" + tasks + "/symbols").header("Authorization", me))
                .andExpect(status().isOk()).andReturn());
        JsonNode list = symbols.get("exports").valueStream().filter(e -> e.get("name").asText().equals("listTasks"))
                .findFirst().orElseThrow();
        assertThat(list.get("kind").asText()).isEqualTo("function");
        assertThat(list.get("usedIn").valueStream().map(u -> u.get("path").asText())).isNotEmpty();
        assertThat(symbols.get("dependents").valueStream().map(d -> d.get("path").asText()))
                .contains("app/api/tasks/route.ts");

    }
}
