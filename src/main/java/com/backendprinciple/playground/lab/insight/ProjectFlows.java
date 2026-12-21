package com.backendprinciple.playground.lab.insight;

import com.backendprinciple.playground.lab.FileClassifier;
import com.backendprinciple.playground.lab.FileLayer;
import com.backendprinciple.playground.lab.insight.ProjectInsights.ApiCall;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Database;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Endpoint;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Source;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Table;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Follows one request through the code, the way you would explain it on a whiteboard: which page sends it, which
 * handler receives it, which service and repository it passes through, which table it reads or writes, and what
 * comes back. The result is a small sequence diagram per endpoint, grouped into features.
 *
 * <p>It reads the handler method's body, follows calls into other project files (up to three hops) and spots
 * database access (Spring Data repositories, SQL strings, Prisma, Drizzle, Supabase). Text analysis, not a compiler,
 * so it shows the main path rather than every branch.
 */
public final class ProjectFlows {

    /** kind: page, api, logic, data, db. */
    public record Participant(String kind, String label, String path) {
    }

    /** One arrow: from and to are indexes into participants; reply arrows point back with the answer. */
    public record Step(int from, int to, String label, boolean reply, String note) {
    }

    /** title: what a person would call it, e.g. "Add a new task". */
    public record Flow(String id, String title, String feature, String method, String path, List<Participant> participants, List<Step> steps) {
    }

    private static final int MAX_FLOWS = 120;
    private static final int MAX_DEPTH = 3;
    private static final int MAX_CALLS_PER_LEVEL = 3;

    private ProjectFlows() {
    }

    static List<Flow> flows(List<Source> sources, List<Endpoint> endpoints, List<ApiCall> calls, Database db,
                            Map<String, Set<String>> uses) {
        Context ctx = new Context(sources, db, uses);
        List<Flow> out = new ArrayList<>();
        for (Endpoint e : endpoints) {
            if (out.size() >= MAX_FLOWS) {
                break;
            }
            out.add(endpointFlow(ctx, e, calls));
        }
        // Frontends that talk to the database directly (Supabase): page -> database, protected by row level security.
        Map<String, Integer> perPage = new HashMap<>();
        for (ApiCall c : calls) {
            if ((c.method().equals("TABLE") || c.method().equals("RPC")) && out.size() < MAX_FLOWS
                    && perPage.merge(c.file() + c.url(), 1, Integer::sum) == 1) {
                out.add(directFlow(ctx, c));
            }
        }
        return out;
    }

    // ------------------------------------------------------------------------------------------------ building

    private static final class Builder {
        final List<Participant> participants = new ArrayList<>();
        final List<Step> steps = new ArrayList<>();
        final Map<String, Integer> index = new HashMap<>();

        int participant(String kind, String label, String path) {
            String key = path != null ? path : kind + ":" + label;
            return index.computeIfAbsent(key, k -> {
                participants.add(new Participant(kind, label, path));
                return participants.size() - 1;
            });
        }

        void step(int from, int to, String label, boolean reply, String note) {
            steps.add(new Step(from, to, label, reply, note));
        }

        /** Columns left to right in the order a request travels: page, endpoint, logic, data access, database. */
        Flow build(String id, String feature, String method, String path) {
            List<String> rank = List.of("page", "api", "logic", "data", "db");
            List<Integer> order = new ArrayList<>();
            for (int i = 0; i < participants.size(); i++) {
                order.add(i);
            }
            order.sort(java.util.Comparator.comparingInt(i -> rank.indexOf(participants.get(i).kind())));
            int[] newIndex = new int[participants.size()];
            for (int i = 0; i < order.size(); i++) {
                newIndex[order.get(i)] = i;
            }
            List<Participant> sorted = order.stream().map(participants::get).toList();
            List<Step> remapped = steps.stream()
                    .map(st -> new Step(newIndex[st.from()], newIndex[st.to()], st.label(), st.reply(), st.note())).toList();
            return new Flow(id, ProjectStory.title(method, path), feature, method, path, sorted, remapped);
        }
    }

    private static Flow endpointFlow(Context ctx, Endpoint e, List<ApiCall> calls) {
        Builder b = new Builder();
        boolean action = e.method().equals("ACTION");
        String handler = action ? e.handler() : handlerName(e);

        // 1. who sends it
        List<String> callers = new ArrayList<>();
        if (action) {
            ctx.uses.forEach((from, targets) -> {
                Source s = ctx.byPath.get(from);
                if (targets.contains(e.file()) && s != null && Pattern.compile("\\b" + Pattern.quote(e.handler()) + "\\b").matcher(s.content()).find()) {
                    callers.add(from);
                }
            });
        } else {
            for (ApiCall c : calls) {
                if (e.file().equals(c.endpointFile()) && ProjectInsights.samePath(e.path(), c.url())
                        && (e.method().equals("ANY") || e.method().equals(c.method())) && !callers.contains(c.file())) {
                    callers.add(c.file());
                }
            }
        }
        int page = callers.isEmpty()
                ? b.participant("page", "Browser / client", null)
                : b.participant("page", shortName(callers.getFirst()), callers.getFirst());
        String apiLabel = e.file().endsWith(".java") || e.file().endsWith(".kt")
                ? className(e.file()) + "." + handler + "()"
                                : shortName(e.file()) + (action || handler.equals("handler") ? "" : " " + handler);
        int api = b.participant("api", apiLabel, e.file());
        String who = callers.isEmpty() ? "A browser or app" : shortName(callers.getFirst());
        if (action) {
            b.step(page, api, "calls " + e.handler() + "()", false,
                    who + " calls the server action " + e.handler() + "(). Next.js turns it into a POST request for you.");
        } else {
            b.step(page, api, e.method() + " " + e.path(), false,
                    who + " sends " + e.method() + " " + e.path() + " to the server, and " + apiLabel + " receives it.");
        }

        // 2. follow the work
        Source src = ctx.byPath.get(e.file());
        if (src != null) {
            trace(ctx, b, src, handler.equals("handler") || handler.startsWith("Edge Function") ? null : handler, api, 1, new LinkedHashSet<>());
        }

        // 3. the answer goes back
        b.step(api, page, action ? "returns the result" : "JSON response", true,
                action ? "The action's return value goes back to the page, which re-renders with the new data."
                        : apiLabel + " sends the result back as JSON, and the page shows it.");
        return b.build(e.method() + " " + e.path() + " " + e.file(), feature(e), e.method(), e.path());
    }

    private static Flow directFlow(Context ctx, ApiCall c) {
        Builder b = new Builder();
        int page = b.participant("page", shortName(c.file()), c.file());
        int db = b.participant("db", ctx.dbLabel(), null);
        String what = c.method().equals("RPC") ? "calls the database function " + c.url() : "reads or writes table " + c.url();
        b.step(page, db, c.method().equals("RPC") ? "supabase.rpc('" + c.url().replace("()", "") + "')" : "supabase.from('" + c.url() + "')",
                false, shortName(c.file()) + " " + what + " straight from the browser with supabase-js. "
                        + "There is no backend in between: row level security policies decide what this user may see or change.");
        b.step(db, page, "rows as JSON", true, "Supabase returns only the rows the policies allow.");
        return b.build("DIRECT " + c.url() + " " + c.file(), "Direct database calls", c.method().equals("RPC") ? "RPC" : "TABLE", c.url());
    }

    /** Follows the calls made inside one method (or a whole file when the method is unknown). */
    private static void trace(Context ctx, Builder b, Source src, String method, int at, int depth, Set<String> seen) {
        if (!seen.add(src.path() + "#" + method) || depth > MAX_DEPTH + 1) {
            return;
        }
        String body = method == null ? null : body(src.content(), method);
        String scope = body != null ? body : (method == null || src.content().length() < 6000 ? src.content() : "");

        // database access written right here
        for (TableUse t : ctx.tablesIn(src, scope, method)) {
            int db = b.participant("db", ctx.dbLabel(), null);
            b.step(at, db, t.verb() + " " + t.table(), false,
                    label(b, at) + " runs " + t.verb() + " on the " + t.table() + " table" + (t.how().isEmpty() ? "." : " (" + t.how() + ")."));
            b.step(db, at, t.verb().equals("SELECT") ? "rows" : "done", true,
                    t.verb().equals("SELECT") ? "The database sends back the matching rows." : "The database confirms the change.");
        }
        if (depth > MAX_DEPTH) {
            return;
        }
        int added = 0;
        for (Call call : ctx.callsIn(src, scope)) {
            if (added >= MAX_CALLS_PER_LEVEL) {
                break;
            }
            Source target = ctx.byPath.get(call.path());
            if (target == null || !followable(target) || dataCarrier(target)) {
                continue;
            }
            added++;
            String kind = dataLayer(target) ? "data" : "logic";
            String name = target.path().endsWith(".java") || target.path().endsWith(".kt") ? className(target.path()) : shortName(target.path());
            int to = b.participant(kind, name, target.path());
            b.step(at, to, call.label(), false, label(b, at) + " calls " + name + (call.method() == null ? "" : "." + call.method() + "()")
                    + ("data".equals(kind) ? " to load or save data." : " to do the work."));
            trace(ctx, b, target, call.method(), to, depth + 1, seen);
            b.step(to, at, "result", true, name + " hands its result back to " + label(b, at) + ".");
        }
    }

    private static String label(Builder b, int i) {
        return b.participants.get(i).label();
    }

    /** Services, repositories and security helpers carry the work; DTOs, entities and UI code do not. */
    private static boolean followable(Source s) {
        FileLayer l = s.layer();
        if (l == FileLayer.SERVICE || l == FileLayer.REPOSITORY || l == FileLayer.SECURITY) {
            return true;
        }
        boolean java = s.path().endsWith(".java") || s.path().endsWith(".kt");
        return !java && l.track() != FileLayer.Track.FRONTEND && (l == FileLayer.OTHER || l == FileLayer.SPRING_CONFIG || l == FileLayer.DOMAIN);
    }

    /** A Java record (like the signed-in user) only holds values; calling me.id() is not a step worth drawing. */
    private static boolean dataCarrier(Source s) {
        return (s.path().endsWith(".java") || s.path().endsWith(".kt"))
                && Pattern.compile("\\brecord\\s+" + Pattern.quote(className(s.path())) + "\\s*[(<]").matcher(s.content()).find();
    }

    private static boolean dataLayer(Source s) {
        return s.layer() == FileLayer.REPOSITORY || s.content().matches("(?s).*interface\\s+\\w+\\s+extends\\s+\\w*Repository<.*");
    }

    private static String handlerName(Endpoint e) {
        String h = e.handler() == null ? "handler" : e.handler().replaceAll("\\(.*", "").strip();
        return h.isEmpty() || h.contains(" ") && !h.startsWith("Edge Function") ? "handler" : h;
    }

    /** File name, with its folder when the name alone says nothing (route.ts, page.tsx, index.ts). */
    static String shortName(String path) {
        String name = ProjectInsights.fileName(path);
        String[] parts = path.split("/");
        if (name.matches("(route|page|layout|index|actions|server|handler)\\.\\w+") && parts.length > 1) {
            return parts[parts.length - 2] + "/" + name;
        }
        return name;
    }

    private static String className(String path) {
        return ProjectInsights.fileName(path).replaceFirst("\\.(java|kt)$", "");
    }

    /** /api/lab/projects/{id} -> "Lab"; server actions are grouped by file. */
    static String feature(Endpoint e) {
        if (e.method().equals("ACTION")) {
            String f = ProjectInsights.fileName(e.file()).replaceFirst("\\.(ts|tsx|js|jsx)$", "");
            return "Server actions (" + f + ")";
        }
        if (e.path().startsWith("/functions/v1/")) {
            return "Edge functions";
        }
        for (String part : e.path().split("/")) {
            if (part.isEmpty() || part.equals("api") || part.matches("v\\d+") || part.startsWith("{") || part.startsWith(":")
                    || part.startsWith("[")) {
                continue;
            }
            String clean = part.replace('-', ' ').replace('_', ' ');
            return Character.toUpperCase(clean.charAt(0)) + clean.substring(1);
        }
        return "Home";
    }

    // ------------------------------------------------------------------------------------------------ parsing

    /**
     * The body of a method or function called {@code name}: the text between its braces, or null when the file
     * only declares it (an interface or repository method) or it cannot be found.
     */
    static String body(String content, String name) {
        Matcher m = Pattern.compile("(?<![.\\w])" + Pattern.quote(name) + "\\s*(?:=\\s*(?:async\\s*)?(?:function\\s*)?)?\\(").matcher(content);
        while (m.find()) {
            int close = matching(content, m.end() - 1, '(', ')');
            if (close < 0) {
                continue;
            }
            int i = close + 1;
            int limit = Math.min(content.length(), i + 300);
            while (i < limit && content.charAt(i) != '{' && content.charAt(i) != ';' && content.charAt(i) != '(') {
                i++;
            }
            if (i < limit && content.charAt(i) == '{') {
                String between = content.substring(close + 1, i);
                if (between.contains("\n\n") || between.matches("(?s).*[=+\\-*/,]\\s*$") && !between.contains("=>")) {
                    continue; // a call followed by an unrelated block, not a declaration
                }
                int end = matching(content, i, '{', '}');
                if (end > i) {
                    return content.substring(i + 1, end);
                }
            }
        }
        return null;
    }

    private static int matching(String s, int open, char o, char c) {
        int depth = 0;
        for (int i = open; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (ch == '"' || ch == '\'' || ch == '`') {
                int j = i + 1;
                while (j < s.length() && s.charAt(j) != ch) {
                    if (s.charAt(j) == '\\') {
                        j++;
                    } else if (s.charAt(j) == '\n' && ch != '`') {
                        break;
                    }
                    j++;
                }
                i = j;
                continue;
            }
            if (ch == o) {
                depth++;
            } else if (ch == c && --depth == 0) {
                return i;
            }
        }
        return -1;
    }

    record Call(String path, String method, String label, int at) {
    }

    record TableUse(String table, String verb, String how) {
    }

    private static final Pattern JAVA_FIELD = Pattern.compile("(?:(?m)^\\s*|\\b(?:private|protected|public|final)\\s+)(?:(?:private|protected|public|static|final)\\s+)*([A-Z]\\w*)(?:<[^>;=(){}]*>)?\\s+(\\w+)\\s*[;=]");
    private static final Pattern JAVA_PARAM = Pattern.compile("([A-Z]\\w*)(?:<[^>,()]*>)?\\s+(\\w+)\\s*[,)]");
    private static final Pattern MEMBER_CALL = Pattern.compile("\\b(\\w+)\\.(\\w+)\\s*\\(");
    private static final Pattern FREE_CALL = Pattern.compile("(?<![.\\w])(\\w+)\\s*\\(");
    private static final Pattern TS_IMPORT_NAMES = Pattern.compile("import\\s+(?:type\\s+)?(?:(\\w+)\\s*,?\\s*)?(?:\\{([^}]*)}|\\*\\s+as\\s+(\\w+))?\\s*from\\s*['\"]([^'\"]+)['\"]");
    private static final Pattern ENTITY = FileClassifier.used("Entity");
    private static final Pattern REPO_ENTITY = Pattern.compile("interface\\s+\\w+\\s+extends\\s+\\w*Repository\\s*<\\s*(\\w+)");
    private static final Pattern SQL = Pattern.compile("(?i)\\b(select\\b[\\s\\S]{0,600}?\\bfrom|insert\\s+into|update|delete\\s+from|join)\\s+\"?(\\w+)\"?");
    private static final Pattern PRISMA = Pattern.compile("\\b(?:prisma|db|client|tx)\\.(\\w+)\\.(findMany|findUnique|findFirst|findUniqueOrThrow|findFirstOrThrow|count|aggregate|groupBy|create|createMany|upsert|update|updateMany|delete|deleteMany)\\s*\\(");
    private static final Pattern DRIZZLE_USE = Pattern.compile("\\.(from|insert|update|delete)\\(\\s*(\\w+)\\s*\\)|\\bdb\\.query\\.(\\w+)\\.");
    private static final Pattern DRIZZLE_DECL = Pattern.compile("(?:const|let)\\s+(\\w+)\\s*=\\s*\\w*Table\\(\\s*['\"](\\w+)['\"]");
    private static final Pattern SUPABASE = Pattern.compile("\\.from\\(\\s*['\"`](\\w+)['\"`]\\s*\\)\\s*\\.\\s*(select|insert|update|upsert|delete)|\\.rpc\\(\\s*['\"`](\\w+)['\"`]");

    private static final class Context {
        final Map<String, Source> byPath = new LinkedHashMap<>();
        final Map<String, String> javaClasses = new HashMap<>();
        final Map<String, String> entityTable = new HashMap<>();
        final Map<String, String> drizzleVars = new HashMap<>();
        final Set<String> tables = new LinkedHashSet<>();
        final Map<String, Set<String>> uses;
        final Database db;

        Context(List<Source> sources, Database db, Map<String, Set<String>> uses) {
            this.db = db;
            this.uses = uses;
            for (Source s : sources) {
                byPath.put(s.path(), s);
                if (s.path().endsWith(".java") || s.path().endsWith(".kt")) {
                    javaClasses.putIfAbsent(className(s.path()), s.path());
                }
                Matcher d = DRIZZLE_DECL.matcher(s.content());
                while (d.find()) {
                    drizzleVars.put(d.group(1), d.group(2));
                }
            }
            for (Table t : db.tables()) {
                tables.add(t.name().toLowerCase(Locale.ROOT));
            }
            // @Entity class -> table: @Table(name = "...") or the class name in snake_case (plural if that is the table).
            Pattern tableName = Pattern.compile("@Table\\s*\\(\\s*(?:name\\s*=\\s*)?\"(\\w+)\"");
            for (Source s : sources) {
                if ((s.path().endsWith(".java") || s.path().endsWith(".kt")) && ENTITY.matcher(s.content()).find()) {
                    String cls = className(s.path());
                    Matcher tn = tableName.matcher(s.content());
                    String table = tn.find() ? tn.group(1) : snake(cls);
                    if (!tables.contains(table) && tables.contains(table + "s")) {
                        table = table + "s";
                    }
                    entityTable.put(cls, table);
                }
            }
        }

        String dbLabel() {
            return db.engine() == null ? "Database" : db.engine();
        }

        /** Calls in {@code scope} that go to another project file. */
        List<Call> callsIn(Source src, String scope) {
            List<Call> out = new ArrayList<>();
            Set<String> seen = new LinkedHashSet<>();
            if (scope.isEmpty()) {
                return out;
            }
            if (src.path().endsWith(".java") || src.path().endsWith(".kt")) {
                Map<String, String> vars = new HashMap<>();
                Matcher f = JAVA_FIELD.matcher(src.content());
                while (f.find()) {
                    vars.put(f.group(2), f.group(1));
                }
                Matcher p = JAVA_PARAM.matcher(src.content());
                while (p.find()) {
                    vars.putIfAbsent(p.group(2), p.group(1));
                }
                Matcher c = MEMBER_CALL.matcher(scope);
                while (c.find()) {
                    String type = vars.getOrDefault(c.group(1), Character.isUpperCase(c.group(1).charAt(0)) ? c.group(1) : null);
                    String path = type == null ? null : javaClasses.get(type);
                    if (path != null && !path.equals(src.path()) && Character.isLowerCase(c.group(2).charAt(0))
                            && seen.add(path + "#" + c.group(2))) {
                        out.add(new Call(path, c.group(2), c.group(1) + "." + c.group(2) + "()", c.start()));
                    }
                }
                return out;
            }
            Map<String, String> named = new HashMap<>();
            Map<String, String> modules = new HashMap<>();
            Matcher im = TS_IMPORT_NAMES.matcher(src.content());
            while (im.find()) {
                String path = ProjectInsights.resolveImport(src.path(), im.group(4), byPath.keySet());
                if (path == null) {
                    continue;
                }
                if (im.group(1) != null) {
                    modules.put(im.group(1), path);
                }
                if (im.group(3) != null) {
                    modules.put(im.group(3), path);
                }
                if (im.group(2) != null) {
                    for (String part : im.group(2).split(",")) {
                        String n = part.strip().replaceFirst("^type\\s+", "");
                        String local = n.contains(" as ") ? n.substring(n.indexOf(" as ") + 4).strip() : n;
                        String original = n.contains(" as ") ? n.substring(0, n.indexOf(" as ")).strip() : n;
                        if (local.matches("\\w+")) {
                            named.put(local, path + "#" + original);
                        }
                    }
                }
            }
            Matcher c = FREE_CALL.matcher(scope);
            while (c.find()) {
                String target = named.get(c.group(1));
                if (target != null && seen.add(target)) {
                    String[] parts = target.split("#", 2);
                    out.add(new Call(parts[0], parts[1], c.group(1) + "()", c.start()));
                }
            }
            Matcher mc = MEMBER_CALL.matcher(scope);
            while (mc.find()) {
                String path = modules.get(mc.group(1));
                if (path == null) {
                    String t = named.get(mc.group(1));
                    path = t == null ? null : t.split("#", 2)[0];
                }
                Source target = path == null ? null : byPath.get(path);
                // prisma.task.findMany() is database access, handled by tablesIn(), not a call into lib/db.ts
                if (target != null && !target.content().contains("PrismaClient")
                        && !target.content().contains("drizzle(") && seen.add(path + "#" + mc.group(2))) {
                    out.add(new Call(path, mc.group(2), mc.group(1) + "." + mc.group(2) + "()", mc.start()));
                }
            }
            out.sort(java.util.Comparator.comparingInt(Call::at));
            return out;
        }

        /** Tables touched in {@code scope}, or by a Spring Data repository method. */
        List<TableUse> tablesIn(Source src, String scope, String method) {
            Map<String, TableUse> out = new LinkedHashMap<>();
            Matcher repo = REPO_ENTITY.matcher(src.content());
            if (repo.find() && method != null) {
                String sql = queryOf(src.content(), method);
                if (sql != null) {
                    addSql(out, sql, "custom @Query");
                } else {
                    String table = entityTable.getOrDefault(repo.group(1), snake(repo.group(1)));
                    String how = isInherited(method) ? "built-in " + method + "() from Spring Data" : "Spring Data builds the SQL from the name " + method + "()";
                    out.put(table, new TableUse(table, verb(method), how));
                }
                return new ArrayList<>(out.values());
            }
            for (String literal : strings(scope)) {
                addSql(out, literal, "");
            }
            Matcher p = PRISMA.matcher(scope);
            while (p.find()) {
                String table = tableFor(p.group(1));
                out.putIfAbsent(table, new TableUse(table, verb(p.group(2)), "Prisma " + p.group(2) + "()"));
            }
            Matcher d = DRIZZLE_USE.matcher(scope);
            while (d.find()) {
                String var = d.group(2) != null ? d.group(2) : d.group(3);
                String table = drizzleVars.get(var);
                if (table != null) {
                    String v = d.group(1) == null || d.group(1).equals("from") ? "SELECT" : d.group(1).toUpperCase(Locale.ROOT);
                    out.putIfAbsent(table, new TableUse(table, v, "Drizzle"));
                }
            }
            Matcher sb = SUPABASE.matcher(scope);
            while (sb.find()) {
                if (sb.group(1) != null) {
                    String v = sb.group(2).equals("select") ? "SELECT" : sb.group(2).equals("upsert") ? "INSERT" : sb.group(2).toUpperCase(Locale.ROOT);
                    out.putIfAbsent(sb.group(1), new TableUse(sb.group(1), v, "supabase-js"));
                } else {
                    out.putIfAbsent(sb.group(3) + "()", new TableUse(sb.group(3) + "()", "CALL", "a database function"));
                }
            }
            return new ArrayList<>(out.values()).subList(0, Math.min(out.size(), 3));
        }

        private void addSql(Map<String, TableUse> out, String sql, String how) {
            Matcher m = SQL.matcher(sql);
            while (m.find()) {
                String table = m.group(2).toLowerCase(Locale.ROOT);
                if (!tables.contains(table) && !entityTable.containsKey(m.group(2))) {
                    continue;
                }
                String kw = m.group(1).toLowerCase(Locale.ROOT);
                String v = kw.startsWith("insert") ? "INSERT" : kw.startsWith("update") ? "UPDATE" : kw.startsWith("delete") ? "DELETE" : "SELECT";
                out.putIfAbsent(table, new TableUse(entityTable.getOrDefault(m.group(2), table), v, how.isEmpty() ? "SQL in the code" : how));
            }
        }

        private String tableFor(String model) {
            for (Table t : db.tables()) {
                if (t.name().equalsIgnoreCase(model)) {
                    return t.name();
                }
            }
            return Character.toUpperCase(model.charAt(0)) + model.substring(1);
        }
    }

    private static List<String> strings(String scope) {
        List<String> out = new ArrayList<>();
        Matcher m = Pattern.compile("\"\"\"([\\s\\S]*?)\"\"\"|\"((?:[^\"\\\\\\n]|\\\\.)*)\"|`([^`]*)`|'((?:[^'\\\\\\n]|\\\\.)*)'").matcher(scope);
        while (m.find()) {
            String s = m.group(1) != null ? m.group(1) : m.group(2) != null ? m.group(2) : m.group(3) != null ? m.group(3) : m.group(4);
            if (s != null && s.length() > 8) {
                out.add(s);
            }
        }
        return out;
    }

    private static String queryOf(String content, String method) {
        Matcher m = Pattern.compile(Pattern.quote(method) + "\\s*\\(").matcher(content);
        if (!m.find()) {
            return null;
        }
        String before = content.substring(Math.max(0, m.start() - 600), m.start());
        int lastSemicolon = before.lastIndexOf(';');
        String tail = lastSemicolon < 0 ? before : before.substring(lastSemicolon);
        int at = tail.lastIndexOf("@Query");
        if (at < 0) {
            return null;
        }
        // "select ..." + "where ..." : join every string literal of the annotation
        StringBuilder sql = new StringBuilder();
        Matcher lit = Pattern.compile("\"((?:[^\"\\\\]|\\\\.)*)\"").matcher(tail.substring(at));
        while (lit.find()) {
            sql.append(lit.group(1)).append(' ');
        }
        return sql.isEmpty() ? null : sql.toString();
    }

    private static boolean isInherited(String method) {
        return method.matches("save|saveAll|saveAndFlush|findById|findAll|findAllById|deleteById|delete|deleteAll|count|existsById|getReferenceById|flush");
    }

    static String verb(String method) {
        String m = method.toLowerCase(Locale.ROOT);
        if (m.startsWith("save") || m.startsWith("upsert")) {
            return "INSERT/UPDATE";
        }
        if (m.startsWith("insert") || m.startsWith("create") || m.startsWith("add") || m.startsWith("persist")) {
            return "INSERT";
        }
        if (m.startsWith("delete") || m.startsWith("remove")) {
            return "DELETE";
        }
        if (m.startsWith("update") || m.startsWith("set") || m.startsWith("mark") || m.startsWith("increment") || m.startsWith("touch")) {
            return "UPDATE";
        }
        return "SELECT";
    }

    private static String snake(String camel) {
        return camel.replaceAll("([a-z0-9])([A-Z])", "$1_$2").toLowerCase(Locale.ROOT);
    }
}
