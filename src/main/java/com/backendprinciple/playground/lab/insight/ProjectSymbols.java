package com.backendprinciple.playground.lab.insight;

import com.backendprinciple.playground.lab.insight.ProjectInsights.Source;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What other files depend on one file: the names it exports (functions, classes, constants) and every line in the
 * project that uses each name. The study editor uses this to warn "renaming this breaks 3 files" while you type.
 * Pure text analysis, no compiler: good enough to point at the right lines, not a guarantee.
 */
public final class ProjectSymbols {

    /** A file that imports or references this one. */
    public record Dependent(String id, String path) {
    }

    public record Usage(String id, String path, List<Integer> lines) {
    }

    /** kind: function, class, const, type, method. */
    public record Export(String name, String kind, int line, List<Usage> usedIn) {
    }

    public record Symbols(String fileId, List<Export> exports, List<Dependent> dependents) {
    }

    private static final Pattern TS_EXPORT = Pattern.compile(
            "^\\s*export\\s+(?:default\\s+)?(?:declare\\s+)?(?:async\\s+)?(function\\*?|class|const|let|var|interface|type|enum|abstract\\s+class)\\s+(\\w+)");
    private static final Pattern TS_EXPORT_LIST = Pattern.compile("^\\s*export\\s*\\{([^}]*)}");
    private static final Pattern JAVA_TYPE = Pattern.compile(
            "^\\s*(?:public\\s+)?(?:abstract\\s+|final\\s+|sealed\\s+)*(class|interface|enum|record)\\s+(\\w+)");
    private static final Pattern JAVA_PUBLIC_METHOD = Pattern.compile(
            "^\\s+(?:public|protected)\\s+(?:static\\s+)?(?:final\\s+)?(?:<[^>]+>\\s+)?[\\w<>\\[\\], ?.]+\\s+(\\w+)\\s*\\(");

    private ProjectSymbols() {
    }

    public static Symbols symbols(List<Source> sources, String fileId) {
        Map<String, Source> byPath = new LinkedHashMap<>();
        sources.forEach(s -> byPath.put(s.path(), s));
        Source file = sources.stream().filter(s -> s.id().equals(fileId)).findFirst().orElse(null);
        if (file == null) {
            return new Symbols(fileId, List.of(), List.of());
        }
        Map<String, Set<String>> uses = ProjectInsights.dependencies(sources, byPath);
        List<Source> dependents = new ArrayList<>();
        uses.forEach((from, targets) -> {
            if (targets.contains(file.path())) {
                dependents.add(byPath.get(from));
            }
        });
        List<Export> exports = new ArrayList<>();
        boolean java = file.path().endsWith(".java") || file.path().endsWith(".kt");
        for (Export e : exportsOf(file.path(), file.content())) {
            // A Java method is called as .name( ; anything else is used by its bare name.
            Pattern use = java && e.kind().equals("method")
                    ? Pattern.compile("\\." + Pattern.quote(e.name()) + "\\s*\\(")
                    : Pattern.compile("\\b" + Pattern.quote(e.name()) + "\\b");
            List<Usage> usedIn = new ArrayList<>();
            for (Source d : dependents) {
                List<Integer> lines = new ArrayList<>();
                String[] dl = d.content().split("\n", -1);
                for (int i = 0; i < dl.length && lines.size() < 20; i++) {
                    if (use.matcher(dl[i]).find()) {
                        lines.add(i + 1);
                    }
                }
                if (!lines.isEmpty()) {
                    usedIn.add(new Usage(d.id(), d.path(), lines));
                }
            }
            exports.add(new Export(e.name(), e.kind(), e.line(), usedIn));
        }
        return new Symbols(fileId, exports,
                dependents.stream().map(d -> new Dependent(d.id(), d.path())).toList());
    }

    /** The names a file offers to the rest of the project, in the order they appear. */
    static List<Export> exportsOf(String path, String content) {
        List<Export> out = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        String[] lines = content.split("\n", -1);
        boolean java = path.endsWith(".java") || path.endsWith(".kt");
        boolean script = path.matches(".*\\.(ts|tsx|js|jsx|mjs|cjs)$");
        String javaType = null;
        for (int i = 0; i < lines.length; i++) {
            String line = lines[i];
            if (script) {
                Matcher m = TS_EXPORT.matcher(line);
                if (m.find() && seen.add(m.group(2))) {
                    String k = m.group(1).replace("abstract ", "").replace("*", "");
                    String kind = switch (k) {
                        case "function" -> "function";
                        case "class" -> "class";
                        case "interface", "type", "enum" -> "type";
                        default -> "const";
                    };
                    out.add(new Export(m.group(2), kind, i + 1, List.of()));
                }
                Matcher list = TS_EXPORT_LIST.matcher(line);
                if (list.find()) {
                    for (String part : list.group(1).split(",")) {
                        String name = part.trim().replaceFirst(".*\\s+as\\s+", "").trim();
                        if (name.matches("\\w+") && !name.equals("default") && seen.add(name)) {
                            out.add(new Export(name, "const", i + 1, List.of()));
                        }
                    }
                }
            } else if (java) {
                Matcher t = JAVA_TYPE.matcher(line);
                if (javaType == null && t.find()) {
                    javaType = t.group(2);
                    seen.add(javaType);
                    out.add(new Export(javaType, "class", i + 1, List.of()));
                    continue;
                }
                Matcher m = JAVA_PUBLIC_METHOD.matcher(line);
                if (javaType != null && m.find() && !m.group(1).equals(javaType) && !line.contains(" class ")
                        && !m.group(1).matches("if|for|while|switch|return|new|catch") && seen.add(m.group(1))) {
                    out.add(new Export(m.group(1), "method", i + 1, List.of()));
                }
            }
        }
        return out;
    }
}
