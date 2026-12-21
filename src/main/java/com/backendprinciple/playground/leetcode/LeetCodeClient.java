package com.backendprinciple.playground.leetcode;

import com.backendprinciple.playground.common.error.ApiException;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Reads the public part of a LeetCode profile: what everybody sees on leetcode.com/u/name without logging in.
 *
 * <p>The address is fixed and the name is checked and sent as a GraphQL variable, so text typed by a user can neither
 * change where the request goes nor what it asks for.
 */
@Component
public class LeetCodeClient {

    static final Pattern USERNAME = Pattern.compile("[A-Za-z0-9_.-]{1,40}");

    /** The calendar can be hidden by its owner, and an error there would empty the whole profile: so it is asked for on its own. */
    private static final String QUERY = """
            query profile($user: String!, $lastYear: Int!) {
              profile: matchedUser(username: $user) { username submitStatsGlobal { acSubmissionNum { difficulty count } } }
              calendar: matchedUser(username: $user) {
                now: userCalendar { streak totalActiveDays submissionCalendar }
                before: userCalendar(year: $lastYear) { submissionCalendar }
              }
              recent: recentAcSubmissionList(username: $user, limit: 8) { title titleSlug timestamp }
            }""";

    private final URI api;
    private final ObjectMapper json;
    private final Clock clock;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER).build();

    @Autowired
    public LeetCodeClient(ObjectMapper json, Clock clock) {
        this(URI.create("https://leetcode.com/graphql"), json, clock);
    }

    LeetCodeClient(URI api, ObjectMapper json, Clock clock) {
        this.api = api;
        this.json = json;
        this.clock = clock;
    }

    /** @param days submissions per day, null when the owner hides the calendar (then streak and activeDays are null too) */
    public record Profile(String username, int solved, int easy, int medium, int hard, Integer streak, Integer activeDays,
                          Map<LocalDate, Integer> days, List<Solved> recent, Instant readAt) {
    }

    public record Solved(String title, String slug, Instant at) {
    }

    /** Empty when LeetCode has no such profile. */
    public Optional<Profile> read(String username) {
        if (!USERNAME.matcher(username).matches()) {
            return Optional.empty();
        }
        JsonNode data;
        try {
            String body = json.writeValueAsString(Map.of("query", QUERY, "variables",
                    Map.of("user", username, "lastYear", LocalDate.now(clock).getYear() - 1)));
            HttpResponse<String> response = http.send(HttpRequest.newBuilder(api).timeout(Duration.ofSeconds(12))
                    .header("Content-Type", "application/json").header("User-Agent", "backend-playground")
                    .POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw unavailable();
            }
            data = json.readTree(response.body()).path("data");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (IOException | JacksonException e) {
            throw unavailable();
        }
        JsonNode profile = data.path("profile");
        return profile.isObject() ? Optional.of(profile(profile, data)) : Optional.empty();
    }

    private Profile profile(JsonNode profile, JsonNode data) {
        Map<String, Integer> solved = new TreeMap<>();
        profile.path("submitStatsGlobal").path("acSubmissionNum")
                .forEach(n -> solved.put(n.path("difficulty").asString(""), n.path("count").asInt(0)));
        JsonNode now = data.path("calendar").path("now");
        boolean open = now.isObject();
        Map<LocalDate, Integer> days = null;
        if (open) {
            days = new TreeMap<>();
            addDays(days, data.path("calendar").path("before"));
            addDays(days, now);
        }
        List<Solved> recent = new ArrayList<>();
        data.path("recent").forEach(r -> recent.add(new Solved(r.path("title").asString(""), r.path("titleSlug").asString(""),
                Instant.ofEpochSecond(r.path("timestamp").asLong(0)))));
        return new Profile(profile.path("username").asString(""), solved.getOrDefault("All", 0), solved.getOrDefault("Easy", 0),
                solved.getOrDefault("Medium", 0), solved.getOrDefault("Hard", 0),
                open ? now.path("streak").asInt(0) : null, open ? now.path("totalActiveDays").asInt(0) : null,
                days, recent, clock.instant());
    }

    /** LeetCode sends the calendar as text inside the JSON: {"1767398400": 3, ...}, the key being midnight UTC. */
    private void addDays(Map<LocalDate, Integer> days, JsonNode calendar) {
        String text = calendar.path("submissionCalendar").asString("");
        if (text.isEmpty()) {
            return;
        }
        try {
            json.readTree(text).properties().forEach(e -> days.put(
                    LocalDate.ofInstant(Instant.ofEpochSecond(Long.parseLong(e.getKey())), ZoneOffset.UTC), e.getValue().asInt(0)));
        } catch (JacksonException | NumberFormatException e) {
            throw unavailable();
        }
    }

    private static ApiException unavailable() {
        return ApiException.unavailable("LeetCode is not answering right now. Try again in a minute.");
    }
}
