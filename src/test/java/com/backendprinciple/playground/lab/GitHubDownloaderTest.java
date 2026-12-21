package com.backendprinciple.playground.lab;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.backendprinciple.playground.common.error.ApiException;
import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class GitHubDownloaderTest {

    private HttpServer server;
    private URI host;
    private final List<String> asked = new CopyOnWriteArrayList<>();

    /** A stand-in for GitHub that knows /owner/project with the branches HEAD and main. */
    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            asked.add(path);
            if (path.equals("/owner/moved/zip/HEAD")) {
                exchange.getResponseHeaders().add("Location", "http://127.0.0.1:1/secret");
                exchange.sendResponseHeaders(302, -1);
            } else if (path.equals("/owner/project/zip/HEAD") || path.equals("/owner/project/zip/main")) {
                byte[] body = "zip bytes".getBytes();
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
            } else {
                exchange.sendResponseHeaders(404, -1);
            }
            exchange.close();
        });
        server.start();
        host = URI.create("http://127.0.0.1:" + server.getAddress().getPort());
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void readsOwnerRepositoryAndBranchFromTheUsualLinks() {
        var plain = new GitHubDownloader.Repo("owner", "my.project", null);
        assertThat(GitHubDownloader.parse("https://github.com/owner/my.project")).isEqualTo(plain);
        assertThat(GitHubDownloader.parse(" github.com/owner/my.project/ ")).isEqualTo(plain);
        assertThat(GitHubDownloader.parse("https://github.com/owner/my.project.git")).isEqualTo(plain);
        assertThat(GitHubDownloader.parse("https://www.github.com/owner/my.project?tab=readme#start")).isEqualTo(plain);
        assertThat(GitHubDownloader.parse("https://github.com/owner/my.project/tree/feature/login").ref()).isEqualTo("feature/login");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "hello", "https://example.com/owner/project", "https://github.com.evil.com/a/b", "https://github.com@evil.com/a/b",
            "https://evil.com/github.com/a/b", "http://127.0.0.1/a/b", "file:///etc/passwd", "https://github.com/owner", "https://github.com/owner/..",
            "https://github.com/owner/project/tree/../../x", "https://github.com/own er/project", "https://github.com/owner/pro%2Fject"})
    void refusesEverythingElse(String link) {
        assertThatThrownBy(() -> GitHubDownloader.parse(link)).isInstanceOf(ApiException.class);
    }

    @Test
    void downloadsTheDefaultBranch() throws Exception {
        Path zip = new GitHubDownloader(host, 1000).download(GitHubDownloader.parse("https://github.com/owner/project"));
        assertThat(zip).hasContent("zip bytes");
        Files.delete(zip);
    }

    @Test
    void aLinkToAFolderFallsBackToItsBranch() throws Exception {
        Files.delete(new GitHubDownloader(host, 1000).download(GitHubDownloader.parse("https://github.com/owner/project/tree/main/backend")));
        assertThat(asked).containsExactly("/owner/project/zip/main/backend", "/owner/project/zip/main");
    }

    @Test
    void explainsMissingAndTooLargeProjectsAndFollowsNoRedirects() {
        assertThatThrownBy(() -> new GitHubDownloader(host, 1000).download(GitHubDownloader.parse("https://github.com/owner/nothing")))
                .hasMessageContaining("private project");
        assertThatThrownBy(() -> new GitHubDownloader(host, 4).download(GitHubDownloader.parse("https://github.com/owner/project")))
                .hasMessageContaining("larger than");
        assertThatThrownBy(() -> new GitHubDownloader(host, 1000).download(GitHubDownloader.parse("https://github.com/owner/moved")))
                .hasMessageContaining("302");
    }
}
