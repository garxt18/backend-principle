package com.backendprinciple.playground.common.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RateLimitFilterTest {

    /** 2 auth requests and 5 other API requests per minute. */
    private final RateLimitFilter filter = new RateLimitFilter(2, 5, 1);

    private int status(String method, String uri) throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(new MockHttpServletRequest(method, uri), response, new MockFilterChain());
        return response.getStatus();
    }

    @Test
    void encodingThePathDoesNotGetAroundTheLoginLimit() throws Exception {
        assertThat(status("POST", "/api/auth/login")).isEqualTo(200);
        assertThat(status("POST", "/%61pi/auth/login")).isEqualTo(200);
        assertThat(status("POST", "/%61pi/auth/login")).isEqualTo(429);
        assertThat(status("POST", "/api/%61uth/login")).isEqualTo(429);
    }

    @Test
    void openingTheLoginPageDoesNotUseUpLoginAttempts() throws Exception {
        assertThat(status("GET", "/api/auth/providers")).isEqualTo(200);
        assertThat(status("GET", "/api/auth/providers")).isEqualTo(200);
        assertThat(status("POST", "/api/auth/refresh")).isEqualTo(200);
        assertThat(status("POST", "/api/auth/login")).isEqualTo(200);
    }

    @Test
    void staticFilesAreNotLimited() throws Exception {
        for (int i = 0; i < 20; i++) {
            assertThat(status("GET", "/assets/index.js")).isEqualTo(200);
        }
    }
}
