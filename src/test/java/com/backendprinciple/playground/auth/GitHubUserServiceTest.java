package com.backendprinciple.playground.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;

class GitHubUserServiceTest {

    private HttpServer server;
    private String answer = "[]";
    private int status = 200;
    private final AtomicReference<String> token = new AtomicReference<>();

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/user/emails", exchange -> {
            token.set(exchange.getRequestHeaders().getFirst("Authorization"));
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            byte[] body = answer.getBytes();
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private String email() {
        return new GitHubUserService("http://127.0.0.1:" + server.getAddress().getPort()).verifiedEmail("token-1");
    }

    @Test
    void onlyThePrimaryAddressCountsAndOnlyIfGitHubVerifiedIt() {
        answer = """
                [{"email":"old@example.com","primary":false,"verified":true,"visibility":null},
                 {"email":"me@example.com","primary":true,"verified":true,"visibility":"private"}]""";
        assertThat(email()).isEqualTo("me@example.com");
        assertThat(token.get()).isEqualTo("Bearer token-1");

        answer = "[{\"email\":\"typed@example.com\",\"primary\":true,\"verified\":false}]";
        assertThat(email()).isNull();
        answer = "[]";
        assertThat(email()).isNull();
    }

    @Test
    void aRefusalFromGitHubEndsTheSignIn() {
        status = 403;
        assertThatThrownBy(this::email).isInstanceOf(OAuth2AuthenticationException.class);
    }
}
