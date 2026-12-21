package com.backendprinciple.playground.lab;

import com.backendprinciple.playground.common.error.ApiException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Downloads a public GitHub repository as a zip, so nobody has to zip and upload a project by hand.
 *
 * <p>The server fetches an address a user typed in, which is dangerous if done carelessly (it could be pointed at
 * internal machines). So the text is never used as an address: only the owner, repository and branch are taken out of
 * it, each checked against GitHub's own naming rules, and the request always goes to GitHub's download host.
 * Redirects are not followed.
 */
@Component
public class GitHubDownloader {

    private static final Pattern REPO = Pattern.compile(
            "^(?:https?://)?(?:www\\.)?github\\.com/([A-Za-z0-9][A-Za-z0-9-]{0,38})/([A-Za-z0-9._-]{1,100}?)(?:\\.git)?"
                    + "(?:/tree/([A-Za-z0-9._/-]{1,200}?))?/?(?:[?#].*)?$");
    private static final Duration TIME_LIMIT = Duration.ofMinutes(5);

    private final URI host;
    private final long maxBytes;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NEVER).build();
    /** A few downloads at a time, so many large ones together cannot fill the disk or the network. */
    private final Semaphore slots = new Semaphore(3);

    @Autowired
    public GitHubDownloader(@Value("${app.lab.max-github-bytes}") long maxBytes) {
        this(URI.create("https://codeload.github.com"), maxBytes);
    }

    GitHubDownloader(URI host, long maxBytes) {
        this.host = host;
        this.maxBytes = maxBytes;
    }

    /** @param ref branch or tag; null = the repository's default branch */
    public record Repo(String owner, String name, String ref) {
        public String url() {
            return "https://github.com/" + owner + "/" + name + (ref == null ? "" : "/tree/" + ref);
        }
    }

    static Repo parse(String link) {
        Matcher m = REPO.matcher(link == null ? "" : link.strip());
        if (!m.matches() || m.group(2).matches("\\.+") || m.group(3) != null && m.group(3).contains("..")) {
            throw ApiException.badRequest("Paste a repository link like https://github.com/owner/project");
        }
        return new Repo(m.group(1), m.group(2), m.group(3));
    }

    /** Downloads into a new temporary file, which the caller deletes. */
    public Path download(Repo repo) {
        if (!slots.tryAcquire()) {
            throw ApiException.unavailable("Several projects are being imported right now. Try again in a minute.");
        }
        try {
            // A link to a folder looks like /tree/<branch>/<folder>: when the whole text is no branch, try its first part.
            String ref = repo.ref() == null ? "HEAD" : repo.ref();
            List<String> refs = ref.contains("/") ? List.of(ref, ref.substring(0, ref.indexOf('/'))) : List.of(ref);
            for (String candidate : refs) {
                Path zip = fetch(repo, candidate);
                if (zip != null) {
                    return zip;
                }
            }
            throw new ApiException(HttpStatus.NOT_FOUND, "repo_not_found", "GitHub has no public project at that link. "
                    + "Check the spelling. For a private project, use Code → Download ZIP on GitHub and upload the zip.");
        } finally {
            slots.release();
        }
    }

    /** The downloaded file, or null when GitHub answers "not found". */
    private Path fetch(Repo repo, String ref) {
        HttpRequest request = HttpRequest.newBuilder(host.resolve("/" + repo.owner() + "/" + repo.name() + "/zip/" + ref))
                .timeout(Duration.ofSeconds(60)).header("User-Agent", "backend-playground").GET().build();
        Path tmp = null;
        boolean ok = false;
        try {
            HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream in = response.body()) {
                if (response.statusCode() == 404) {
                    return null;
                }
                if (response.statusCode() != 200) {
                    throw ApiException.unavailable("GitHub did not send the project (answer " + response.statusCode()
                            + "). Try again in a moment.");
                }
                tmp = Files.createTempFile("lab-github-", ".zip");
                copy(in, tmp);
            }
            ok = true;
            return tmp;
        } catch (IOException e) {
            throw ApiException.unavailable("Could not reach GitHub. Try again in a moment.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw ApiException.unavailable("The import was interrupted. Try again.");
        } finally {
            if (!ok && tmp != null) {
                try {
                    Files.deleteIfExists(tmp);
                } catch (IOException ignored) {
                    // the operating system cleans its temp folder
                }
            }
        }
    }

    private void copy(InputStream in, Path target) throws IOException {
        long deadline = System.nanoTime() + TIME_LIMIT.toNanos();
        long total = 0;
        byte[] buffer = new byte[64 * 1024];
        try (OutputStream out = Files.newOutputStream(target)) {
            int n;
            while ((n = in.read(buffer)) != -1) {
                total += n;
                if (total > maxBytes) {
                    throw ApiException.badRequest("This repository is larger than " + maxBytes / 1_000_000
                            + " MB, even without its history.");
                }
                if (System.nanoTime() > deadline) {
                    throw ApiException.unavailable("GitHub is sending this project too slowly. Try again later.");
                }
                out.write(buffer, 0, n);
            }
        }
    }
}
