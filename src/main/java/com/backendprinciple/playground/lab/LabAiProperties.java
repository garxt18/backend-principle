package com.backendprinciple.playground.lab;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Optional AI explanations. Leave both keys empty and the playground stays free and rule-based.
 *
 * @param provider     "anthropic" or "gemini"; empty picks whichever key is set (Anthropic first)
 * @param anthropicKey ANTHROPIC_API_KEY
 * @param geminiKey    GEMINI_API_KEY
 * @param model        override the model; empty uses the provider default
 * @param dailyLimit   AI answers per user per day (cached answers are free and not counted)
 */
@ConfigurationProperties(prefix = "app.lab.ai")
public record LabAiProperties(String provider, String anthropicKey, String geminiKey, String model, int dailyLimit) {

    public static final String DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";
    public static final String DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

    /** "anthropic", "gemini", or null when AI is off. */
    public String activeProvider() {
        boolean anthropic = anthropicKey != null && !anthropicKey.isBlank();
        boolean gemini = geminiKey != null && !geminiKey.isBlank();
        if ("gemini".equalsIgnoreCase(provider) && gemini) {
            return "gemini";
        }
        if ("anthropic".equalsIgnoreCase(provider) && anthropic) {
            return "anthropic";
        }
        return anthropic ? "anthropic" : gemini ? "gemini" : null;
    }

    public String activeModel() {
        if (model != null && !model.isBlank()) {
            return model.strip();
        }
        return "gemini".equals(activeProvider()) ? DEFAULT_GEMINI_MODEL : DEFAULT_ANTHROPIC_MODEL;
    }

    public int limit() {
        return dailyLimit > 0 ? dailyLimit : 20;
    }
}
