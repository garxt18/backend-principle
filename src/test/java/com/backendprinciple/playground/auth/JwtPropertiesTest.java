package com.backendprinciple.playground.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class JwtPropertiesTest {

    private static String secretFor(String configured) {
        return new JwtProperties(configured, "test", Duration.ofMinutes(15), Duration.ofDays(14), true, Duration.ofSeconds(30)).secret();
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "  ", "local-dev-only-secret-change-me-please-0123456789",
            "change-me-to-a-long-random-string-of-32+-chars", "replace-with-a-long-random-string"})
    void aMissingOrPublishedSecretIsReplacedByARandomOne(String configured) {
        assertThat(secretFor(configured)).isNotEqualTo(configured).hasSizeGreaterThanOrEqualTo(32)
                .isNotEqualTo(secretFor(configured));
    }

    @Test
    void yourOwnSecretIsKept() {
        assertThat(secretFor("a-private-secret-that-is-long-enough-1234")).isEqualTo("a-private-secret-that-is-long-enough-1234");
    }
}
