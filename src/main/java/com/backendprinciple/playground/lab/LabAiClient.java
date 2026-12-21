package com.backendprinciple.playground.lab;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.models.beta.AnthropicBeta;
import com.anthropic.models.beta.messages.BetaContentBlock;
import com.anthropic.models.beta.messages.BetaMessage;
import com.anthropic.models.beta.messages.BetaStopReason;
import com.anthropic.models.beta.messages.BetaTextBlock;
import com.anthropic.models.beta.messages.MessageCreateParams;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** Sends one question to the configured AI provider and returns its text answer. */
@Component
public class LabAiClient {

    /** Why an answer stopped short, so the caller can tell the learner. */
    public record Answer(String text, boolean declined, boolean cutOff) {
    }

    private final LabAiProperties props;
    private final ObjectMapper json;
    private final RestClient gemini = geminiClient();
    private volatile AnthropicClient anthropic;

    public LabAiClient(LabAiProperties props, ObjectMapper json) {
        this.props = props;
        this.json = json;
    }

    /** With time limits: a provider that hangs must not keep the learner (and our connection) waiting forever. */
    private static RestClient geminiClient() {
        var http = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
        http.setReadTimeout(Duration.ofSeconds(90));
        return RestClient.builder().baseUrl("https://generativelanguage.googleapis.com").requestFactory(http).build();
    }

    public Answer ask(String system, String user) {
        return "gemini".equals(props.activeProvider()) ? askGemini(system, user) : askClaude(system, user);
    }

    private Answer askClaude(String system, String user) {
        MessageCreateParams params = MessageCreateParams.builder()
                .model(props.activeModel())
                .maxTokens(8000L)
                .system(system)
                .addUserMessage(user)
                // If the model declines, the API retries on a fallback model instead of returning nothing.
                .addBeta(AnthropicBeta.SERVER_SIDE_FALLBACK_2026_07_01)
                .fallbacksDefault()
                .build();
        BetaMessage message = claude().beta().messages().create(params);
        String text = message.content().stream()
                .map(BetaContentBlock::text)
                .flatMap(Optional::stream)
                .map(BetaTextBlock::text)
                .collect(Collectors.joining("\n"))
                .strip();
        BetaStopReason stop = message.stopReason().orElse(null);
        return new Answer(text, BetaStopReason.REFUSAL.equals(stop), BetaStopReason.MAX_TOKENS.equals(stop));
    }

    private AnthropicClient claude() {
        AnthropicClient c = anthropic;
        if (c == null) {
            synchronized (this) {
                if (anthropic == null) {
                    anthropic = AnthropicOkHttpClient.builder().apiKey(props.anthropicKey().strip())
                            .timeout(Duration.ofSeconds(120)).build();
                }
                c = anthropic;
            }
        }
        return c;
    }

    private Answer askGemini(String system, String user) {
        Map<String, Object> body = Map.of(
                "system_instruction", Map.of("parts", List.of(Map.of("text", system))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", user)))),
                "generationConfig", Map.of("maxOutputTokens", 8000));
        String raw = gemini.post()
                .uri("/v1beta/models/{model}:generateContent", props.activeModel())
                .header("x-goog-api-key", props.geminiKey().strip())
                .contentType(MediaType.APPLICATION_JSON)
                .body(json.writeValueAsString(body))
                .retrieve()
                .body(String.class);
        JsonNode candidate = json.readTree(raw == null ? "{}" : raw).path("candidates").path(0);
        StringBuilder text = new StringBuilder();
        for (JsonNode part : candidate.path("content").path("parts")) {
            text.append(part.path("text").asString(""));
        }
        String finish = candidate.path("finishReason").asString("");
        return new Answer(text.toString().strip(), finish.equals("SAFETY") || finish.equals("PROHIBITED_CONTENT"),
                finish.equals("MAX_TOKENS"));
    }
}
