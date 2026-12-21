package com.backendprinciple.playground.lab;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.lab.LineDiff.Line;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Finding things in a project, and seeing what changed between two versions of one. */
@Service
public class LabExploreService {

    private static final int MAX_MATCHES = 300;
    private static final int MAX_PER_FILE = 20;
    private static final int MAX_LINE = 240;

    private final LabService lab;
    private final LabFileRepository files;

    public LabExploreService(LabService lab, LabFileRepository files) {
        this.lab = lab;
        this.files = files;
    }

    // ---- search -----------------------------------------------------------------------------------

    public record Match(int line, String text) {
    }

    /** @param total matches in this file; {@code matches} holds the first ones */
    public record FileMatches(UUID id, String path, String layerLabel, int total, List<Match> matches) {
    }

    /** @param cut more was found than is listed */
    public record SearchResult(int files, int matches, boolean cut, List<FileMatches> results) {
    }

    @Transactional(readOnly = true)
    public SearchResult search(UUID userId, UUID projectId, String query) {
        ProjectStack stack = lab.visibleProject(userId, projectId).getStack();
        String wanted = query.strip().toLowerCase(Locale.ROOT);
        if (wanted.length() < 2) {
            throw ApiException.badRequest("Type at least 2 characters");
        }
        List<FileMatches> results = new ArrayList<>();
        int total = 0;
        int shown = 0;
        for (LabFile f : files.findContaining(projectId, wanted)) {
            List<Match> matches = new ArrayList<>();
            int inFile = 0;
            int number = 0;
            for (String line : f.getContent().lines().toList()) {
                number++;
                int at = line.toLowerCase(Locale.ROOT).indexOf(wanted);
                if (at < 0) {
                    continue;
                }
                inFile++;
                if (matches.size() < MAX_PER_FILE && shown < MAX_MATCHES) {
                    matches.add(new Match(number, around(line, at)));
                    shown++;
                }
            }
            total += inFile;
            results.add(new FileMatches(f.getId(), f.getPath(), f.getLayer().label(stack), inFile, matches));
        }
        return new SearchResult(results.size(), total, shown < total, results);
    }

    /** The line itself, or for a very long one the part around the match. */
    private static String around(String line, int at) {
        String text = line.strip();
        if (text.length() <= MAX_LINE) {
            return text;
        }
        int from = Math.clamp(at - 60, 0, Math.max(0, line.length() - MAX_LINE));
        return (from > 0 ? "…" : "") + line.substring(from, Math.min(line.length(), from + MAX_LINE)).strip() + "…";
    }

    // ---- compare ----------------------------------------------------------------------------------

    public enum Change { ADDED, REMOVED, CHANGED }

    public record FileChange(String path, Change change, String layerLabel, int added, int removed) {
    }

    public record Comparison(String beforeName, String afterName, int same, int linesAdded, int linesRemoved,
                             List<FileChange> changes) {
    }

    public record FileDiff(String path, List<Line> lines) {
    }

    @Transactional(readOnly = true)
    public Comparison compare(UUID userId, UUID before, UUID after) {
        LabProject a = lab.visibleProject(userId, before);
        LabProject b = lab.visibleProject(userId, after);
        Map<String, LabFile> old = byPath(before);
        Map<String, LabFile> now = byPath(after);
        Map<String, FileChange> changes = new TreeMap<>();
        int same = 0;
        for (LabFile f : now.values()) {
            LabFile was = old.get(f.getPath());
            String layer = f.getLayer().label(b.getStack());
            if (was == null) {
                changes.put(f.getPath(), new FileChange(f.getPath(), Change.ADDED, layer, f.getLineCount(), 0));
            } else if (was.getContent().equals(f.getContent())) {
                same++;
            } else {
                List<Line> lines = LineDiff.diff(was.getContent().lines().toList(), f.getContent().lines().toList());
                changes.put(f.getPath(), new FileChange(f.getPath(), Change.CHANGED, layer,
                        count(lines, LineDiff.Type.ADDED), count(lines, LineDiff.Type.REMOVED)));
            }
        }
        for (LabFile f : old.values()) {
            if (!now.containsKey(f.getPath())) {
                changes.put(f.getPath(), new FileChange(f.getPath(), Change.REMOVED, f.getLayer().label(a.getStack()),
                        0, f.getLineCount()));
            }
        }
        List<FileChange> list = List.copyOf(changes.values());
        return new Comparison(a.getName(), b.getName(), same, list.stream().mapToInt(FileChange::added).sum(),
                list.stream().mapToInt(FileChange::removed).sum(), list);
    }

    @Transactional(readOnly = true)
    public FileDiff diff(UUID userId, UUID before, UUID after, String path) {
        lab.visibleProject(userId, before);
        lab.visibleProject(userId, after);
        List<String> a = linesOf(before, path);
        List<String> b = linesOf(after, path);
        if (a == null && b == null) {
            throw ApiException.notFound("File");
        }
        return new FileDiff(path, LineDiff.diff(a == null ? List.of() : a, b == null ? List.of() : b));
    }

    private List<String> linesOf(UUID projectId, String path) {
        return files.findFirstByProjectIdAndPath(projectId, path).map(f -> f.getContent().lines().toList()).orElse(null);
    }

    private Map<String, LabFile> byPath(UUID projectId) {
        return files.findByProjectIdOrderByBuildOrder(projectId).stream()
                .collect(Collectors.toMap(LabFile::getPath, Function.identity(), (x, y) -> x));
    }

    private static int count(List<Line> lines, LineDiff.Type type) {
        return (int) lines.stream().filter(l -> l.type() == type).count();
    }
}
