package com.backendprinciple.playground.lab.insight;

import com.backendprinciple.playground.lab.FileClassifier;
import com.backendprinciple.playground.lab.FileLayer;
import com.backendprinciple.playground.lab.JavaText;
import com.backendprinciple.playground.lab.ProjectStack;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Reads a whole uploaded project and explains how it is put together: hosting and environment variables, git
 * hygiene, the database schema, the API endpoints and who calls them, where AI is used, what each file is for, and
 * an architecture map of the layers and how they connect.
 *
 * <p>Pure and stateless: plain text in, a description out. No code from the project is ever run. Heuristics
 * (regular expressions over the source), not a compiler - good enough to understand a project, not to prove it.
 *
 * <p>Secrets: values of environment variables are never read into the result, only their names.
 */
public final class ProjectInsights {

    private ProjectInsights() {
    }

    // =============================================================================================== model

    /** One file of the project, as stored by the Rebuild Lab. */
    public record Source(String id, String path, String content, FileLayer layer) {
    }

    public record Insights(String stack, String stackLabel, Map<String, Integer> languages, List<Service> services,
                           List<EnvVar> envVars, GitCheck git, Database database, List<Endpoint> endpoints,
                           List<ApiCall> apiCalls, List<AiUse> ai, List<FileInfo> files, Architecture architecture,
                           List<ProjectFlows.Flow> flows,
                           ProjectStory.Story story) {
    }

    /** A platform the project runs on or talks to (Vercel, Render, Neon...), and how to work with it. */
    public record Service(String name, String kind, String evidence, List<String> howTo) {
    }

    public record EnvVar(String name, boolean secret, boolean publicToBrowser, boolean documented, List<String> usedIn) {
    }

    public record GitCheck(boolean hasGitignore, boolean ignoresEnv, boolean ignoresDependencies, List<String> secretFiles,
                           List<String> advice) {
    }

    public record Database(String engine, String access, List<Table> tables, List<Relation> relations, List<DbObject> objects,
                           List<String> notes) {
    }

    /** Things in the database besides tables: extensions, functions (RPC), triggers, row-level security policies. */
    public record DbObject(String kind, String name, String on, String file, String about) {
    }

    public record Table(String name, String file, List<Column> columns) {
    }

    public record Column(String name, String type, boolean primaryKey, String references) {
    }

    public record Relation(String from, String to, String via) {
    }

    public record Endpoint(String method, String path, String file, String handler) {
    }

    public record ApiCall(String method, String url, String file, String endpointFile) {
    }

    public record AiUse(String provider, String file, String how) {
    }

    /**
     * @param section where the file is explained: SETUP, BACKEND, DATABASE, AI or FRONTEND
     * @param uses    project files this file imports or calls
     */
    public record FileInfo(String id, String path, String layer, String section, String summary, List<String> uses) {
    }

    public record Architecture(List<Tier> tiers, List<Edge> edges) {
    }

    public record Tier(String id, String label, String about, List<Node> nodes) {
    }

    public record Node(String id, String label, String path, String kind) {
    }

    /** kind: import (code uses code), http (frontend calls an endpoint), sql (code reads a table), external. */
    public record Edge(String from, String to, String kind) {
    }

    // =============================================================================================== entry

    public static Insights analyze(List<Source> sources, ProjectStack stack) {
        Map<String, Source> byPath = new LinkedHashMap<>();
        sources.forEach(s -> byPath.put(s.path(), s));

        Map<String, Integer> languages = new TreeMap<>();
        sources.forEach(s -> languages.merge(language(s.path()), 1, Integer::sum));

        // Tests often contain sample controllers, SQL and fetch calls in strings: leave them out of the picture.
        List<Source> code = sources.stream().filter(s -> !isTest(s)).toList();
        List<EnvVar> envVars = envVars(sources);
        GitCheck git = git(sources);
        Database database = database(code, stack);
        List<Endpoint> endpoints = endpoints(code);
        List<ApiCall> apiCalls = apiCalls(code, endpoints);
        List<AiUse> ai = aiUses(code);
        List<Service> services = services(sources, stack, envVars);
        Map<String, Set<String>> uses = dependencies(sources, byPath);
        List<FileInfo> files = fileInfos(sources, stack, endpoints, apiCalls, ai, database, uses);
        Architecture architecture = architecture(sources, stack, uses, apiCalls, database, ai);

        List<ProjectFlows.Flow> flows = ProjectFlows.flows(code, endpoints, apiCalls, database, uses);
        ProjectStory.Story story = ProjectStory.tell(sources, stack, files, endpoints, apiCalls, database, ai, services);
        return new Insights(stack.name(), stack.label(), languages, services, envVars, git, database, endpoints, apiCalls,
                ai, files, architecture, flows, story);
    }

    static boolean isTest(Source s) {
        return s.layer() == FileLayer.TEST || s.path().matches("(.*/)?(src/test/|__tests__/|tests?/).*") || s.path().matches(".*\\.(test|spec)\\.[jt]sx?$");
    }

    // =============================================================================================== env vars

    private static final Pattern NODE_ENV = Pattern.compile("process\\.env\\.([A-Z][A-Z0-9_]+)|process\\.env\\[['\"]([A-Z][A-Z0-9_]+)['\"]\\]");
    private static final Pattern VITE_ENV = Pattern.compile("import\\.meta\\.env\\.([A-Z][A-Z0-9_]+)");
    private static final Pattern PLACEHOLDER_ENV = Pattern.compile("\\$\\{([A-Z][A-Z0-9_]+)(?::[^}]*)?}");
    private static final Pattern JAVA_ENV = Pattern.compile("System\\.getenv\\(\\s*\"([A-Z][A-Z0-9_]+)\"");
    private static final Pattern DOTENV_KEY = Pattern.compile("(?m)^\\s*(?:export\\s+)?([A-Z][A-Z0-9_]+)\\s*=");
    private static final Pattern SECRET_NAME = Pattern.compile("KEY|SECRET|TOKEN|PASSWORD|PASS\\b|PASSWD|PRIVATE|CREDENTIAL|DATABASE_URL|DB_URL|DSN|_URI$|CONNECTION");
    private static final Set<String> NOT_APP_VARS = Set.of("NODE_ENV", "PORT", "CI", "HOME", "PATH", "PWD", "DEV", "PROD", "MODE",
            "SSR", "BASE_URL");

    static List<EnvVar> envVars(List<Source> sources) {
        Map<String, Set<String>> used = new TreeMap<>();
        Set<String> documented = new HashSet<>();
        for (Source s : sources) {
            String name = fileName(s.path());
            if (FileClassifier.isEnvFile(name)) {
                Matcher m = DOTENV_KEY.matcher(s.content());
                while (m.find()) {
                    if (FileClassifier.isExampleEnv(name)) {
                        documented.add(m.group(1));
                    }
                    used.computeIfAbsent(m.group(1), k -> new TreeSet<>());
                }
                continue; // values in .env files are never read
            }
            for (Pattern p : List.of(NODE_ENV, VITE_ENV, PLACEHOLDER_ENV, JAVA_ENV)) {
                Matcher m = p.matcher(s.content());
                while (m.find()) {
                    String var = m.group(1) != null ? m.group(1) : m.group(2);
                    if (var != null && !NOT_APP_VARS.contains(var)) {
                        used.computeIfAbsent(var, k -> new TreeSet<>()).add(s.path());
                    }
                }
            }
        }
        List<EnvVar> out = new ArrayList<>();
        used.forEach((name, files) -> {
            boolean browser = name.startsWith("NEXT_PUBLIC_") || name.startsWith("VITE_") || name.startsWith("REACT_APP_");
            out.add(new EnvVar(name, !browser && SECRET_NAME.matcher(name).find(), browser, documented.contains(name),
                    List.copyOf(files)));
        });
        return out;
    }

    // =============================================================================================== git

    static GitCheck git(List<Source> sources) {
        String gitignore = sources.stream().filter(s -> s.path().equals(".gitignore") || s.path().endsWith("/.gitignore"))
                .map(Source::content).reduce("", (a, b) -> a + "\n" + b);
        boolean has = sources.stream().anyMatch(s -> fileName(s.path()).equals(".gitignore"));
        boolean ignoresEnv = Pattern.compile("(?m)^\\s*/?(\\*\\.env|\\.env(\\*|\\.\\*|\\.local)?|\\.env\\*?)\\s*$").matcher(gitignore).find();
        boolean ignoresDeps = Pattern.compile("(?m)^\\s*/?(node_modules|target|build|dist|\\.next)/?\\s*$").matcher(gitignore).find();
        List<String> secretFiles = sources.stream().map(Source::path)
                .filter(p -> FileClassifier.isEnvFile(fileName(p)) && !FileClassifier.isExampleEnv(fileName(p))).sorted().toList();

        List<String> advice = new ArrayList<>();
        if (!secretFiles.isEmpty()) {
            advice.add("This upload contains " + String.join(", ", secretFiles) + ". Real .env files hold passwords and API keys: "
                    + "never push them. If one was ever pushed, change every secret in it - deleting the file later does not remove it from git history.");
        }
        if (!has) {
            advice.add("There is no .gitignore. Add one before the first commit so .env, node_modules and build output never get pushed.");
        } else if (!ignoresEnv) {
            advice.add(".gitignore does not list .env - add a line `.env*` and keep a committed .env.example with empty values instead.");
        }
        if (has && !ignoresDeps) {
            advice.add(".gitignore does not list your dependency or build folders (node_modules, target, dist, .next). They are rebuilt on every deploy and should not be in git.");
        }
        advice.add("Safe to push: source code, package.json / pom.xml and their lock files, migrations, .env.example with empty values, README, Dockerfile, CI files.");
        advice.add("Never push: .env, .env.local, service-account JSON files, private keys, database dumps with real users, node_modules, target, dist.");
        advice.add("Work on a branch: `git switch -c feature/my-change`, commit, then `git push -u origin feature/my-change` and open a pull request. Merge into main only when it works.");
        return new GitCheck(has, ignoresEnv, ignoresDeps, secretFiles, advice);
    }

    // =============================================================================================== database

    private static final Pattern CREATE_TABLE = Pattern.compile("(?i)create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?[\"`]?(?:\\w+\\.)?[\"`]?(\\w+)[\"`]?\\s*\\(");
    private static final Pattern DROP_TABLE = Pattern.compile("(?i)drop\\s+table\\s+(?:if\\s+exists\\s+)?([\\w\"`., \\t\\r\\n]+?)\\s*(?:cascade|restrict)?\\s*;");
    private static final Pattern MIGRATION_NUMBER = Pattern.compile("^[Vv]?(\\d{1,18})");
    private static final Pattern ALTER_ADD = Pattern.compile("(?i)alter\\s+table\\s+(?:if\\s+exists\\s+)?[\"`]?(\\w+)[\"`]?\\s+add\\s+(?:column\\s+)?(?:if\\s+not\\s+exists\\s+)?[\"`]?(\\w+)[\"`]?\\s+([\\w() ,]+?)(?:\\s+(?:not\\s+null|null|default|references|unique|primary)|,|;|\\n)");
    private static final Pattern REFERENCES = Pattern.compile("(?i)references\\s+[\"`]?(\\w+)[\"`]?");
    private static final Pattern PRISMA_MODEL = Pattern.compile("(?s)\\bmodel\\s+(\\w+)\\s*\\{(.*?)\\n}");
    private static final Pattern PRISMA_PROVIDER = Pattern.compile("provider\\s*=\\s*\"(postgresql|mysql|sqlite|mongodb|sqlserver|cockroachdb)\"");
    private static final Pattern JPA_ENTITY = FileClassifier.used("Entity");
    private static final Pattern JPA_TABLE = Pattern.compile("@Table\\s*\\(\\s*(?:name\\s*=\\s*)?\"(\\w+)\"");
    private static final Pattern JAVA_CLASS = Pattern.compile("\\b(?:class|record|interface|enum)\\s+(\\w+)");
    private static final Pattern JAVA_FIELD = Pattern.compile("(?m)^\\s*(?:@[\\w.]+(?:\\([^)]*\\))?\\s*)*(?:private|protected|public)\\s+(?!static|final\\s+static)(?:final\\s+)?([\\w<>, ?]+?)\\s+(\\w+)\\s*(?:=[^;]*)?;");
    private static final Pattern DRIZZLE_TABLE = Pattern.compile("(?:pgTable|mysqlTable|sqliteTable)\\(\\s*['\"](\\w+)['\"]\\s*,\\s*\\{(.*?)\\}\\s*[,)]", Pattern.DOTALL);
    private static final Pattern MONGOOSE_MODEL = Pattern.compile("model\\(\\s*['\"](\\w+)['\"]");

    static Database database(List<Source> sources, ProjectStack stack) {
        Map<String, Table> tables = new LinkedHashMap<>();
        List<Relation> relations = new ArrayList<>();
        List<DbObject> objects = new ArrayList<>();
        Set<String> access = new LinkedHashSet<>();
        String engine = null;
        List<String> notes = new ArrayList<>();
        String all = joinedManifests(sources);

        // Migrations count in the order they run (V2 before V10), because a later one can delete a table again.
        sources.stream().filter(s -> s.path().toLowerCase(Locale.ROOT).endsWith(".sql"))
                .sorted(Comparator.comparingLong(ProjectInsights::migrationNumber)).forEach(s -> {
                    parseSql(s, tables, relations);
                    parseSqlObjects(s, objects);
                });
        for (Source s : sources) {
            String lower = s.path().toLowerCase(Locale.ROOT);
            String c = s.content();
            if (lower.endsWith(".prisma")) {
                access.add("Prisma");
                Matcher prov = PRISMA_PROVIDER.matcher(c);
                if (prov.find()) {
                    engine = engineName(prov.group(1));
                }
                parsePrisma(s, tables, relations);
            } else if (lower.endsWith(".java") && JPA_ENTITY.matcher(c).find()) {
                access.add("Spring Data JPA (Hibernate)");
                parseJpaEntity(s, tables, relations);
            } else if (lower.matches(".*\\.(ts|js|mjs|cjs)$")) {
                Matcher d = DRIZZLE_TABLE.matcher(c);
                while (d.find()) {
                    access.add("Drizzle ORM");
                    List<Column> cols = new ArrayList<>();
                    for (String line : d.group(2).split(",\\s*\\n|\\n")) {
                        Matcher col = Pattern.compile("^\\s*(\\w+)\\s*:\\s*(\\w+)\\(").matcher(line);
                        if (col.find()) {
                            cols.add(new Column(col.group(1), col.group(2), line.contains("primaryKey"), refTarget(line)));
                        }
                    }
                    tables.putIfAbsent(d.group(1), new Table(d.group(1), s.path(), cols));
                }
                Matcher mg = MONGOOSE_MODEL.matcher(c);
                if (c.contains("mongoose")) {
                    while (mg.find()) {
                        access.add("Mongoose");
                        tables.putIfAbsent(mg.group(1), new Table(mg.group(1), s.path(), List.of()));
                    }
                }
            }
        }

        if (engine == null) {
            if (all.contains("org.postgresql") || all.matches("(?s).*\"(pg|postgres|@neondatabase/serverless|@vercel/postgres)\"\\s*:.*")
                    || all.contains("postgresql://") || all.contains("jdbc:postgresql")) {
                engine = "PostgreSQL";
            } else if (all.contains("mysql")) {
                engine = "MySQL";
            } else if (all.contains("mongoose") || all.contains("\"mongodb\"") || all.contains("mongodb+srv")) {
                engine = "MongoDB";
            } else if (all.contains("sqlite")) {
                engine = "SQLite";
            } else if (all.contains("com.h2database")) {
                engine = "H2 (in-memory)";
            }
        }
        if (all.contains("spring-boot-starter-jdbc") && !all.contains("data-jpa")) {
            access.add("Spring JDBC (plain SQL)");
        }
        if (all.contains("flyway")) {
            notes.add("Flyway runs the files in db/migration in version order (V1, V2...) on startup and records them in flyway_schema_history. Never edit a migration that already ran - add a new one.");
        }
        if (all.contains("liquibase")) {
            notes.add("Liquibase applies the changelog files on startup and tracks them in databasechangelog.");
        }
        for (String[] lib : new String[][] {{"\"drizzle-orm\"", "Drizzle ORM"}, {"\"typeorm\"", "TypeORM"},
                {"\"sequelize\"", "Sequelize"}, {"\"knex\"", "Knex query builder"}, {"\"@supabase/supabase-js\"", "Supabase client"},
                {"\"pg\"", "node-postgres (plain SQL)"}, {"\"postgres\"", "postgres.js (plain SQL)"}, {"\"@prisma/client\"", "Prisma"},
                {"\"mongoose\"", "Mongoose"}, {"\"@neondatabase/serverless\"", "Neon serverless driver"}}) {
            if (all.contains(lib[0])) {
                access.add(lib[1]);
            }
        }
        if ("PostgreSQL".equals(engine)) {
            notes.add("PostgreSQL stores each table as rows on disk. A primary key gets an index automatically; foreign keys do not, so columns you filter or join on often need their own index.");
            notes.add("Every query runs inside a transaction. Queries from your code arrive over a connection pool (HikariCP in Spring, the driver's pool in Node), because opening a new connection per request is slow.");
        }
        if (stack == ProjectStack.SPRING && access.contains("Spring Data JPA (Hibernate)")) {
            notes.add("With JPA, repository method names like findByEmail become SQL automatically, and an @Entity class is one table: each field is a column.");
        }
        if (access.contains("Prisma")) {
            notes.add("With Prisma, schema.prisma is the source of truth: `prisma migrate dev` turns changes into SQL migrations, and `prisma generate` builds the typed client your code imports.");
        }
        if (objects.stream().anyMatch(o -> o.kind().equals("POLICY") || o.kind().equals("RLS"))) {
            notes.add("Row-level security (RLS) means the database itself checks every query against the signed-in user, so the browser can talk to Supabase directly and still only see its own rows.");
        }
        if (objects.stream().anyMatch(o -> o.kind().equals("TRIGGER"))) {
            notes.add("Triggers run inside the database when rows are inserted, updated or deleted - logic that happens even if no app code asks for it.");
        }
        return new Database(engine, String.join(", ", access), List.copyOf(tables.values()), relations, objects, notes);
    }

    private static final Pattern SQL_EXTENSION = Pattern.compile("(?i)create\\s+extension\\s+(?:if\\s+not\\s+exists\\s+)?[\"`]?([\\w-]+)");
    private static final Pattern SQL_FUNCTION = Pattern.compile("(?i)create\\s+(?:or\\s+replace\\s+)?function\\s+(?:[\"`]?\\w+[\"`]?\\.)?[\"`]?(\\w+)[\"`]?\\s*\\(");
    private static final Pattern SQL_TRIGGER = Pattern.compile("(?i)create\\s+(?:or\\s+replace\\s+)?(?:constraint\\s+)?trigger\\s+[\"`]?(\\w+)[\"`]?[\\s\\S]*?\\bon\\s+(?:\\w+\\.)?[\"`]?(\\w+)[\"`]?[\\s\\S]*?execute\\s+(?:function|procedure)\\s+(?:\\w+\\.)?(\\w+)");
    private static final Pattern SQL_POLICY = Pattern.compile("(?i)create\\s+policy\\s+(?:\"([^\"]+)\"|(\\w+))\\s+on\\s+(?:\\w+\\.)?[\"`]?(\\w+)[\"`]?(?:[\\s\\S]*?\\bfor\\s+(select|insert|update|delete|all))?");
    private static final Pattern SQL_RLS = Pattern.compile("(?i)alter\\s+table\\s+(?:\\w+\\.)?[\"`]?(\\w+)[\"`]?\\s+enable\\s+row\\s+level\\s+security");

    private static void parseSqlObjects(Source s, List<DbObject> objects) {
        String c = stripSqlComments(s.content());
        Matcher e = SQL_EXTENSION.matcher(c);
        while (e.find()) {
            objects.add(new DbObject("EXTENSION", e.group(1), null, s.path(), extensionAbout(e.group(1))));
        }
        Matcher f = SQL_FUNCTION.matcher(c);
        while (f.find()) {
            String body = c.substring(f.end(), Math.min(c.length(), f.end() + 4000));
            int end = body.toLowerCase(Locale.ROOT).indexOf("create ");
            String head = end > 0 ? body.substring(0, end) : body;
            boolean definer = head.toLowerCase(Locale.ROOT).contains("security definer");
            boolean trigger = head.toLowerCase(Locale.ROOT).contains("returns trigger");
            objects.add(new DbObject("FUNCTION", f.group(1), null, s.path(), trigger
                    ? "Trigger function: runs automatically when rows change"
                    : definer ? "RPC function that runs with its owner's rights (security definer) - it must check the caller's role itself"
                    : "SQL function the app can call (in Supabase: supabase.rpc('" + f.group(1) + "'))"));
        }
        Matcher t = SQL_TRIGGER.matcher(c);
        while (t.find()) {
            objects.add(new DbObject("TRIGGER", t.group(1), t.group(2).toLowerCase(Locale.ROOT), s.path(),
                    "Runs " + t.group(3) + "() automatically when rows in " + t.group(2) + " change"));
        }
        Matcher p = SQL_POLICY.matcher(c);
        while (p.find()) {
            String name = p.group(1) != null ? p.group(1) : p.group(2);
            String op = p.group(4) == null ? "all" : p.group(4).toLowerCase(Locale.ROOT);
            objects.add(new DbObject("POLICY", name, p.group(3).toLowerCase(Locale.ROOT), s.path(),
                    "Row-level security: decides which rows a signed-in user may " + (op.equals("all") ? "read and change" : op)));
        }
        Matcher rls = SQL_RLS.matcher(c);
        while (rls.find()) {
            objects.add(new DbObject("RLS", rls.group(1).toLowerCase(Locale.ROOT), rls.group(1).toLowerCase(Locale.ROOT), s.path(),
                    "Row-level security is on: without a matching policy nobody can see any row"));
        }
    }

    private static String extensionAbout(String name) {
        return switch (name.toLowerCase(Locale.ROOT)) {
            case "postgis" -> "Maps and geography: points, areas, distances, 'is this address inside the delivery zone'";
            case "pgcrypto" -> "Random tokens, hashing and encryption inside SQL";
            case "citext" -> "Case-insensitive text, handy for emails";
            case "pg_cron" -> "Runs SQL on a schedule, like a cron job inside the database";
            case "pg_net" -> "Lets the database send HTTP requests (for example to call a worker)";
            case "uuid-ossp" -> "Generates UUIDs";
            case "pg_trgm" -> "Fuzzy text search (similar spellings)";
            case "vector" -> "pgvector: stores AI embeddings for similarity search";
            default -> "Adds extra features to PostgreSQL";
        };
    }

    private static long migrationNumber(Source s) {
        Matcher m = MIGRATION_NUMBER.matcher(FileClassifier.fileName(s.path()));
        return m.find() ? Long.parseLong(m.group(1)) : Long.MAX_VALUE;
    }

    /** Only tables of earlier files are removed: a file that creates and drops the same table usually holds its own undo. */
    private static void removeDropped(String path, String sql, Map<String, Table> tables, List<Relation> relations) {
        if (path.toLowerCase(Locale.ROOT).matches(".*(down|rollback|undo|revert).*|(.*/)?U\\d+__.*")) {
            return;
        }
        Matcher m = DROP_TABLE.matcher(sql);
        while (m.find()) {
            for (String name : m.group(1).split(",")) {
                String plain = name.replaceAll("[\"`]", "").strip().toLowerCase(Locale.ROOT);
                String table = plain.substring(plain.lastIndexOf('.') + 1);
                tables.remove(table);
                relations.removeIf(r -> r.from().equals(table) || r.to().equals(table));
            }
        }
    }

    private static void parseSql(Source s, Map<String, Table> tables, List<Relation> relations) {
        String c = stripSqlComments(s.content());
        removeDropped(s.path(), c, tables, relations);
        Matcher m = CREATE_TABLE.matcher(c);
        while (m.find()) {
            String table = m.group(1).toLowerCase(Locale.ROOT);
            int start = m.end();
            int end = matchingParen(c, start - 1);
            if (end < 0) {
                continue;
            }
            List<Column> cols = new ArrayList<>();
            Set<String> pk = new HashSet<>();
            Map<String, String> fk = new HashMap<>();
            for (String part : splitTopLevel(c.substring(start, end))) {
                String p = part.strip();
                String lp = p.toLowerCase(Locale.ROOT);
                if (lp.startsWith("primary key")) {
                    Matcher k = Pattern.compile("\\(([^)]*)\\)").matcher(p);
                    if (k.find()) {
                        for (String col : k.group(1).split(",")) {
                            pk.add(col.strip().replace("\"", "").toLowerCase(Locale.ROOT));
                        }
                    }
                } else if (lp.startsWith("foreign key") || lp.startsWith("constraint")) {
                    Matcher k = Pattern.compile("(?i)foreign\\s+key\\s*\\(([^)]*)\\)\\s*references\\s+[\"`]?(\\w+)").matcher(p);
                    if (k.find()) {
                        fk.put(k.group(1).strip().replace("\"", "").toLowerCase(Locale.ROOT), k.group(2).toLowerCase(Locale.ROOT));
                    }
                    Matcher k2 = Pattern.compile("(?i)primary\\s+key\\s*\\(([^)]*)\\)").matcher(p);
                    if (k2.find()) {
                        for (String col : k2.group(1).split(",")) {
                            pk.add(col.strip().replace("\"", "").toLowerCase(Locale.ROOT));
                        }
                    }
                } else if (!lp.startsWith("unique") && !lp.startsWith("check") && !lp.startsWith("index") && !lp.startsWith("key ")
                        && !lp.startsWith("exclude")) {
                    Matcher col = Pattern.compile("^[\"`]?(\\w+)[\"`]?\\s+([A-Za-z]+(?:\\s*\\([^)]*\\))?(?:\\s+(?:varying|precision|with(?:out)?\\s+time\\s+zone))?(?:\\[\\])?)").matcher(p);
                    if (col.find()) {
                        String name = col.group(1).toLowerCase(Locale.ROOT);
                        Matcher ref = REFERENCES.matcher(p);
                        String target = ref.find() ? ref.group(1).toLowerCase(Locale.ROOT) : null;
                        cols.add(new Column(name, col.group(2).toUpperCase(Locale.ROOT), lp.contains("primary key"), target));
                    }
                }
            }
            List<Column> fixed = new ArrayList<>();
            for (Column col : cols) {
                String ref = col.references() != null ? col.references() : fk.get(col.name());
                fixed.add(new Column(col.name(), col.type(), col.primaryKey() || pk.contains(col.name()), ref));
                if (ref != null) {
                    relations.add(new Relation(table, ref, col.name()));
                }
            }
            tables.put(table, new Table(table, s.path(), fixed));
        }
        Matcher a = ALTER_ADD.matcher(c);
        while (a.find()) {
            String table = a.group(1).toLowerCase(Locale.ROOT);
            Table t = tables.get(table);
            if (t != null && t.columns().stream().noneMatch(col -> col.name().equalsIgnoreCase(a.group(2)))) {
                List<Column> cols = new ArrayList<>(t.columns());
                cols.add(new Column(a.group(2).toLowerCase(Locale.ROOT), a.group(3).strip().toUpperCase(Locale.ROOT), false, null));
                tables.put(table, new Table(t.name(), t.file(), cols));
            }
        }
    }

    private static void parsePrisma(Source s, Map<String, Table> tables, List<Relation> relations) {
        Set<String> models = new HashSet<>();
        Matcher names = PRISMA_MODEL.matcher(s.content());
        while (names.find()) {
            models.add(names.group(1));
        }
        Matcher m = PRISMA_MODEL.matcher(s.content());
        while (m.find()) {
            String model = m.group(1);
            String body = m.group(2);
            Matcher map = Pattern.compile("@@map\\(\\s*\"(\\w+)\"").matcher(body);
            String table = map.find() ? map.group(1) : model;
            List<Column> cols = new ArrayList<>();
            for (String line : body.split("\n")) {
                Matcher f = Pattern.compile("^\\s*(\\w+)\\s+(\\w+)(\\[])?(\\?)?(.*)$").matcher(line);
                if (!f.find() || line.strip().startsWith("//") || line.strip().startsWith("@@")) {
                    continue;
                }
                String type = f.group(2);
                if (models.contains(type)) {
                    if (f.group(3) == null) { // the side that holds the foreign key
                        Matcher fields = Pattern.compile("fields:\\s*\\[(\\w+)").matcher(f.group(5));
                        relations.add(new Relation(table, type, fields.find() ? fields.group(1) : f.group(1)));
                    }
                    continue;
                }
                cols.add(new Column(f.group(1), type + (f.group(4) != null ? "?" : ""), f.group(5).contains("@id"), null));
            }
            tables.put(table, new Table(table, s.path(), cols));
        }
    }

    private static void parseJpaEntity(Source s, Map<String, Table> tables, List<Relation> relations) {
        String c = s.content();
        Matcher cls = JAVA_CLASS.matcher(c);
        if (!cls.find()) {
            return;
        }
        Matcher tn = JPA_TABLE.matcher(c);
        String table = tn.find() ? tn.group(1) : snake(cls.group(1));
        List<Column> cols = new ArrayList<>();
        Matcher f = JAVA_FIELD.matcher(c);
        while (f.find()) {
            String decl = f.group(0);
            String type = f.group(1).strip();
            String name = f.group(2);
            if (decl.contains("@Transient") || decl.contains(" static ")) {
                continue;
            }
            if (decl.contains("@ManyToOne") || decl.contains("@OneToOne")) {
                Matcher jc = Pattern.compile("@JoinColumn\\s*\\(\\s*name\\s*=\\s*\"(\\w+)\"").matcher(decl);
                String column = jc.find() ? jc.group(1) : snake(name) + "_id";
                cols.add(new Column(column, "FK -> " + type, false, snake(type)));
                relations.add(new Relation(table, snake(type), column));
                continue;
            }
            if (decl.contains("@OneToMany") || decl.contains("@ManyToMany") || type.startsWith("List<") || type.startsWith("Set<")) {
                continue;
            }
            Matcher cn = Pattern.compile("@Column\\s*\\([^)]*name\\s*=\\s*\"(\\w+)\"").matcher(decl);
            cols.add(new Column(cn.find() ? cn.group(1) : snake(name), type, decl.contains("@Id"), null));
        }
        // A migration's columns (real SQL types) beat the entity's, but the entity still names the table.
        tables.putIfAbsent(table, new Table(table, s.path(), cols));
    }

    // =============================================================================================== endpoints

    private static final Pattern SPRING_CLASS_MAPPING = Pattern.compile("@RequestMapping\\s*\\(([^)]*)\\)");
    /** The path among an annotation's arguments: the unnamed value, or value = / path =, but not produces = or params =. */
    private static final Pattern MAPPING_PATH = Pattern.compile("(?:^|\\b(?:value|path)\\s*=)\\s*\\{?\\s*\"([^\"]*)\"");
    private static final Pattern SPRING_METHOD_MAPPING = Pattern.compile("@(Get|Post|Put|Patch|Delete|Request)Mapping\\b(?:\\s*\\(([^)]*)\\))?"
            + "(?:\\s*@\\w+(?:\\s*\\([^)]*\\))?)*\\s*(?:(?:public|protected|private|static|final)\\s+)*[\\w<>\\[\\],.? ]+?\\s+(\\w+)\\s*\\(");
    private static final Pattern EXPRESS_ROUTE = Pattern.compile("\\b(app|router|\\w+Router|server|fastify)\\.(get|post|put|patch|delete|all)\\s*\\(\\s*[`'\"]([^`'\"]+)[`'\"]");
    private static final Pattern EXPRESS_USE = Pattern.compile("\\.use\\(\\s*[`'\"](/[^`'\"]*)[`'\"]\\s*,\\s*(?:[\\w.]+\\s*,\\s*)*(\\w+)\\s*\\)");
    private static final Pattern NEST_CONTROLLER = Pattern.compile("@Controller\\(\\s*['\"]([^'\"]*)['\"]");
    private static final Pattern NEST_ROUTE = Pattern.compile("@(Get|Post|Put|Patch|Delete)\\(\\s*(?:['\"]([^'\"]*)['\"])?\\s*\\)\\s*(?:@\\w+\\([^)]*\\)\\s*)*(?:async\\s+)?(\\w+)\\s*\\(");
    private static final Pattern NEXT_HANDLER = Pattern.compile("export\\s+(?:async\\s+)?(?:function|const)\\s+(GET|POST|PUT|PATCH|DELETE)\\b");
    private static final Pattern USE_SERVER_TOP = Pattern.compile("\\A(\\s|//[^\\n]*\\n|/\\*.*?\\*/)*['\"]use server['\"]", Pattern.DOTALL);
    private static final Pattern EXPORTED_FUNCTION = Pattern.compile("export\\s+async\\s+function\\s+(\\w+)|export\\s+const\\s+(\\w+)\\s*=\\s*async");
    private static final Pattern IMPORT_DEFAULT = Pattern.compile("import\\s+(\\w+)\\s+from\\s+['\"]([^'\"]+)['\"]|(?:const|let|var)\\s+(\\w+)\\s*=\\s*require\\(\\s*['\"]([^'\"]+)['\"]");

    static List<Endpoint> endpoints(List<Source> sources) {
        List<Endpoint> out = new ArrayList<>();
        Map<String, String> routerPrefix = expressPrefixes(sources);
        for (Source s : sources) {
            String c = s.content();
            String p = s.path();
            if (p.endsWith(".java") && Pattern.compile("@(Rest)?Controller\\b").matcher(c).find()) {
                c = JavaText.withoutComments(c);
                int classAt = indexOfClass(c);
                Matcher cm = SPRING_CLASS_MAPPING.matcher(c);
                String prefix = cm.find() && cm.start() < classAt ? mappingPath(cm.group(1)) : "";
                Matcher m = SPRING_METHOD_MAPPING.matcher(c);
                int from = classAt;
                while (m.find(from)) {
                    from = m.end();
                    String args = m.group(2) == null ? "" : m.group(2);
                    String method = m.group(1).equals("Request") ? requestMethod(args) : m.group(1).toUpperCase(Locale.ROOT);
                    out.add(new Endpoint(method, joinPath(prefix, mappingPath(args)), p, m.group(3)));
                }
            } else if (p.matches(".*\\.(ts|tsx|js|jsx|mjs|cjs)$") && USE_SERVER_TOP.matcher(c).find()) {
                Matcher a = EXPORTED_FUNCTION.matcher(c);
                while (a.find()) {
                    String fn = a.group(1) != null ? a.group(1) : a.group(2);
                    out.add(new Endpoint("ACTION", fn + "()", p, fn));
                }
            } else if (p.matches("(.*/)?supabase/functions/[^/]+/index\\.(ts|js)")) {
                String fn = p.replaceFirst("^(.*/)?supabase/functions/", "").replaceFirst("/index\\.(ts|js)$", "");
                out.add(new Endpoint("POST", "/functions/v1/" + fn, p, "Edge Function " + fn));
            } else if (p.matches(".*\\.(ts|js|mjs|cjs)$")) {
                String route = p.replaceFirst("^(.*/)?src/", "").replaceFirst("^(.*/)?(?=app/|pages/)", "");
                if (route.matches("app/api/.*route\\.(ts|js)")) {
                    String url = "/" + route.replaceFirst("^app/", "").replaceFirst("/route\\.(ts|js)$", "")
                            .replaceAll("\\(([^)]*)\\)/", "");
                    Matcher h = NEXT_HANDLER.matcher(c);
                    while (h.find()) {
                        out.add(new Endpoint(h.group(1), url, p, h.group(1)));
                    }
                } else if (route.startsWith("pages/api/")) {
                    out.add(new Endpoint("ANY", "/" + route.replaceFirst("^pages/", "").replaceFirst("(/index)?\\.(ts|js)$", ""), p, "handler"));
                } else {
                    Matcher nc = NEST_CONTROLLER.matcher(c);
                    if (nc.find()) {
                        Matcher r = NEST_ROUTE.matcher(c);
                        while (r.find()) {
                            out.add(new Endpoint(r.group(1).toUpperCase(Locale.ROOT), joinPath(nc.group(1), r.group(2) == null ? "" : r.group(2)), p, r.group(3)));
                        }
                        continue;
                    }
                    Matcher r = EXPRESS_ROUTE.matcher(c);
                    String prefix = routerPrefix.getOrDefault(p, "");
                    while (r.find()) {
                        String method = r.group(2).toUpperCase(Locale.ROOT);
                        out.add(new Endpoint(method.equals("ALL") ? "ANY" : method, joinPath(r.group(1).equals("app") ? "" : prefix, r.group(3)), p,
                                handlerAfter(c, r.end())));
                    }
                }
            }
        }
        out.sort(Comparator.comparing(Endpoint::path).thenComparing(Endpoint::method));
        return out;
    }

    /** app.use('/api/tasks', taskRouter) + import taskRouter from './routes/tasks' -> routes/tasks.ts gets /api/tasks. */
    private static Map<String, String> expressPrefixes(List<Source> sources) {
        Set<String> paths = new HashSet<>();
        sources.forEach(s -> paths.add(s.path()));
        Map<String, String> out = new HashMap<>();
        for (Source s : sources) {
            if (!s.path().matches(".*\\.(ts|js|mjs|cjs)$")) {
                continue;
            }
            Map<String, String> imported = new HashMap<>();
            Matcher im = IMPORT_DEFAULT.matcher(s.content());
            while (im.find()) {
                String name = im.group(1) != null ? im.group(1) : im.group(3);
                String from = im.group(2) != null ? im.group(2) : im.group(4);
                String resolved = resolveImport(s.path(), from, paths);
                if (resolved != null) {
                    imported.put(name, resolved);
                }
            }
            Matcher use = EXPRESS_USE.matcher(s.content());
            while (use.find()) {
                String file = imported.get(use.group(2));
                if (file != null) {
                    out.put(file, use.group(1));
                }
            }
        }
        return out;
    }

    // =============================================================================================== api calls

    private static final Pattern CALL = Pattern.compile("\\b(fetch|axios(?:\\.(get|post|put|patch|delete))?|(?:api|http|client|instance|request)(?:\\.(get|post|put|patch|delete))?|useSWR|useQuery)\\s*(?:<[^>()]*>)?\\(\\s*[`'\"]((?:https?://[^/`'\"]+)?/[^`'\"\\s]*)[`'\"]");
    private static final Pattern METHOD_OPTION = Pattern.compile("method\\s*:\\s*['\"](\\w+)['\"]");

    static List<ApiCall> apiCalls(List<Source> sources, List<Endpoint> endpoints) {
        List<ApiCall> out = new ArrayList<>();
        for (Source s : sources) {
            if (!s.path().matches(".*\\.(ts|tsx|js|jsx|vue|svelte|html)$") || s.layer().track() != FileLayer.Track.FRONTEND
                    && !s.path().matches(".*(lib|services?|api|hooks|utils)/.*")) {
                continue;
            }
            Matcher m = CALL.matcher(s.content());
            while (m.find()) {
                String explicit = m.group(2) != null ? m.group(2) : m.group(3);
                String method;
                if (explicit != null) {
                    method = explicit.toUpperCase(Locale.ROOT);
                } else {
                    String after = s.content().substring(m.end(), Math.min(s.content().length(), m.end() + 240));
                    Matcher mo = METHOD_OPTION.matcher(after);
                    method = mo.find() && after.indexOf(')') > mo.start() ? mo.group(1).toUpperCase(Locale.ROOT) : "GET";
                }
                String url = m.group(4).replaceFirst("^https?://[^/]+", "");
                if (!url.startsWith("/")) {
                    continue;
                }
                Endpoint match = endpoints.stream().filter(e -> samePath(e.path(), url) && (e.method().equals("ANY") || e.method().equals(method)))
                        .findFirst().orElse(endpoints.stream().filter(e -> samePath(e.path(), url)).findFirst().orElse(null));
                out.add(new ApiCall(method, url, s.path(), match == null ? null : match.file()));
            }
            Matcher sb = SUPABASE_CALL.matcher(s.content());
            while (sb.find()) {
                if (sb.group(1) != null) {
                    out.add(new ApiCall("TABLE", sb.group(1), s.path(), null));
                } else if (sb.group(2) != null) {
                    out.add(new ApiCall("RPC", sb.group(2) + "()", s.path(), null));
                } else {
                    out.add(new ApiCall("POST", "/functions/v1/" + sb.group(3), s.path(),
                            endpoints.stream().filter(e -> e.path().equals("/functions/v1/" + sb.group(3))).map(Endpoint::file).findFirst().orElse(null)));
                }
            }
        }
        return out;
    }

    /** supabase.from('orders'), supabase.rpc('claim_pass'), supabase.functions.invoke('send-emails'). */
    private static final Pattern SUPABASE_CALL = Pattern.compile("\\.from\\(\\s*['\"`](\\w+)['\"`]\\s*\\)\\s*\\.\\s*(?:select|insert|update|upsert|delete)|\\.rpc\\(\\s*['\"`](\\w+)['\"`]|functions\\.invoke\\(\\s*['\"`]([\\w-]+)['\"`]");

    // =============================================================================================== AI

    private static final String[][] AI_PROVIDERS = {
            {"openai", "OpenAI"}, {"@anthropic-ai/sdk", "Anthropic Claude"}, {"anthropic", "Anthropic Claude"},
            {"@google/generative-ai", "Google Gemini"}, {"@google/genai", "Google Gemini"}, {"@ai-sdk/", "Vercel AI SDK"},
            {"from 'ai'", "Vercel AI SDK"}, {"from \"ai\"", "Vercel AI SDK"}, {"langchain", "LangChain"},
            {"ollama", "Ollama (local models)"}, {"org.springframework.ai", "Spring AI"}, {"groq-sdk", "Groq"},
            {"cohere", "Cohere"}, {"@huggingface/", "Hugging Face"}, {"replicate", "Replicate"}};

    static List<AiUse> aiUses(List<Source> sources) {
        List<AiUse> out = new ArrayList<>();
        for (Source s : sources) {
            if (!s.path().matches(".*\\.(ts|tsx|js|jsx|mjs|java|kt|py)$")) {
                continue;
            }
            String c = s.content();
            String importArea = c.length() > 4000 ? c.substring(0, 4000) : c;
            for (String[] p : AI_PROVIDERS) {
                if (importArea.contains(p[0]) && (p[0].length() > 6 || importArea.contains("import") || importArea.contains("require"))) {
                    String how = c.contains("embedding") || c.contains("Embedding") ? "creates embeddings (numbers that capture meaning) for search"
                            : c.contains("stream") || c.contains("Stream") ? "streams a chat answer token by token"
                            : c.contains("ChatClient") || c.contains("chat") || c.contains("messages") ? "sends a chat prompt and reads the reply"
                            : "calls the model";
                    out.add(new AiUse(p[1], s.path(), how));
                    break;
                }
            }
        }
        return out;
    }

    // =============================================================================================== hosting

    static List<Service> services(List<Source> sources, ProjectStack stack, List<EnvVar> envVars) {
        List<Service> out = new ArrayList<>();
        Set<String> names = new HashSet<>();
        sources.forEach(s -> names.add(fileName(s.path())));
        String manifests = joinedManifests(sources);
        String configText = sources.stream().filter(s -> FileClassifier.isExampleEnv(fileName(s.path())) || fileName(s.path()).startsWith("application")
                || s.path().endsWith(".yaml") || s.path().endsWith(".toml") || s.path().endsWith(".json")).map(Source::content)
                .reduce("", (a, b) -> a + "\n" + b);

        if (names.contains("vercel.json") || stack == ProjectStack.NEXTJS || manifests.contains("\"@vercel/")) {
            out.add(new Service("Vercel", "Hosting", names.contains("vercel.json") ? "vercel.json" : "Next.js / Vercel packages", List.of(
                    "Environment variables: Project -> Settings -> Environment Variables. Set each one for Production, Preview and Development; `vercel env pull .env.local` copies them to your laptop.",
                    "Logs: Project -> Logs for live function logs, or open a deployment -> Runtime Logs. Build errors are in the deployment's Build Logs.",
                    "GitHub: import the repo once. Every push to main deploys production; every other branch and pull request gets its own preview URL.",
                    "Variables starting with NEXT_PUBLIC_ or VITE_ are copied into the browser bundle - never put a secret in one.")));
        }
        Source vercelJson = sources.stream().filter(s -> s.path().equals("vercel.json") || s.path().endsWith("/vercel.json")).findFirst().orElse(null);
        if (vercelJson != null && vercelJson.content().contains("\"crons\"")) {
            List<String> how = new ArrayList<>();
            Matcher cron = Pattern.compile("\"path\"\\s*:\\s*\"([^\"]+)\"\\s*,\\s*\"schedule\"\\s*:\\s*\"([^\"]+)\"|\"schedule\"\\s*:\\s*\"([^\"]+)\"\\s*,\\s*\"path\"\\s*:\\s*\"([^\"]+)\"").matcher(vercelJson.content());
            while (cron.find()) {
                String path = cron.group(1) != null ? cron.group(1) : cron.group(4);
                String when = cron.group(2) != null ? cron.group(2) : cron.group(3);
                how.add("Vercel calls " + path + " on the schedule `" + when + "` (cron format: minute hour day month weekday, in UTC).");
            }
            how.add("Cron runs show up in Project -> Settings -> Cron Jobs, and their output in the function logs. Protect the route with CRON_SECRET so strangers cannot trigger it.");
            out.add(new Service("Vercel Cron Jobs", "Scheduled jobs", "vercel.json crons", how));
        }
        if (manifests.contains("\"@vercel/blob\"")) {
            out.add(new Service("Vercel Blob", "File storage", "@vercel/blob", List.of(
                    "Stores uploaded files (images, PDFs) and returns a public URL. The BLOB_READ_WRITE_TOKEN variable lets the server upload; never expose it to the browser.")));
        }
        if (manifests.contains("\"resend\"") || manifests.contains("\"nodemailer\"")) {
            out.add(new Service(manifests.contains("\"resend\"") ? "Resend" : "SMTP email (nodemailer)", "Email", "email package", List.of(
                    "Sending email needs an API key or SMTP password in an environment variable, and a verified sender domain so mail does not land in spam.")));
        }
        if (names.contains("pubspec.yaml")) {
            out.add(new Service("Flutter app", "Mobile / desktop app", "pubspec.yaml", List.of(
                    "A Flutter (Dart) app lives in this repo. pubspec.yaml lists its packages; `flutter run` starts it and `flutter build apk` makes an Android install file.",
                    "It talks to the same backend over HTTP, so every API route it calls must keep working for older app versions still on people's phones.")));
        }
        if (names.contains("config.toml") && sources.stream().anyMatch(s -> s.path().contains("supabase/"))) {
            out.add(new Service("Supabase CLI", "Local development", "supabase/config.toml", List.of(
                    "`supabase start` runs the whole Supabase stack locally in Docker; `supabase db push` applies the files in supabase/migrations to the hosted project.")));
        }
        if (names.contains("render.yaml")) {
            out.add(new Service("Render", "Hosting", "render.yaml", List.of(
                    "Environment variables: open the service -> Environment. A Blueprint (render.yaml) can create them for you; values marked sync: false are typed in the dashboard.",
                    "Logs: the service's Logs tab streams stdout. Search there for errors after a deploy.",
                    "GitHub: the service is linked to a repo and branch and redeploys on every push to it (Auto-Deploy).",
                    "Free web services sleep after 15 idle minutes and take ~30-60 s to wake up.")));
        }
        if (names.contains("railway.json") || names.contains("railway.toml") || configText.contains("railway.app") || configText.contains("rlwy.net")) {
            out.add(new Service("Railway", "Hosting", "Railway config or URL", List.of(
                    "Environment variables: open the service -> Variables. Reference another service's value with ${{Postgres.DATABASE_URL}}.",
                    "Logs: service -> Deployments -> View logs.",
                    "GitHub: connect the repo in the service settings; pushes to the chosen branch redeploy.")));
        }
        if (names.contains("netlify.toml")) {
            out.add(new Service("Netlify", "Hosting", "netlify.toml", List.of(
                    "Environment variables: Site configuration -> Environment variables.",
                    "Logs: Deploys -> a deploy -> Deploy log; Functions -> a function for runtime logs.")));
        }
        if (names.contains("Dockerfile")) {
            out.add(new Service("Docker", "Container", "Dockerfile", List.of(
                    "The Dockerfile describes how to build an image of the app; any host that runs containers (Render, Railway, Fly.io, a VPS) can run it.",
                    "Pass configuration with environment variables (docker run -e or docker-compose `environment:`), never by baking secrets into the image.")));
        }
        if (configText.contains("neon.tech") || manifests.contains("@neondatabase/")) {
            out.add(new Service("Neon", "Database", "neon.tech URL or Neon driver", List.of(
                    "Connection string: Neon console -> your project -> Connect. Use the pooled URL (host contains -pooler) for serverless apps on Vercel.",
                    "SSL is required: keep ?sslmode=require at the end of the URL.",
                    "Branches: Neon can copy the whole database into a branch for testing a migration safely.")));
        }
        if (configText.contains("supabase.co") || manifests.contains("@supabase/") || sources.stream().anyMatch(s -> s.path().contains("supabase/migrations/"))) {
            out.add(new Service("Supabase", "Database", "supabase.co URL or Supabase client", List.of(
                    "Keys: Project Settings -> API. The anon key may be used in the browser (Row Level Security protects data); the service_role key is a full-access secret for the server only.",
                    "Connection string: Project Settings -> Database. Port 6543 is the pooler (use it from serverless functions), 5432 is a direct connection.",
                    "Logs: Logs & Analytics in the dashboard; the Table Editor shows your data.")));
        }
        if (configText.contains("render.com") && configText.contains("dpg-")) {
            out.add(new Service("Render PostgreSQL", "Database", "Render database URL", List.of(
                    "Connection details: the database's Info page has an internal URL (same region services) and an external URL (your laptop).",
                    "Free Render databases expire after a limited time - export a backup before then.")));
        }
        if (configText.contains("mongodb+srv") || manifests.contains("\"mongoose\"")) {
            out.add(new Service("MongoDB", "Database", "MongoDB driver or URL", List.of(
                    "Atlas: Database -> Connect -> Drivers gives the mongodb+srv:// URL; add your host's IP (or 0.0.0.0/0 for serverless) under Network Access.")));
        }
        if (envVars.stream().anyMatch(v -> v.name().contains("UPSTASH") || v.name().contains("REDIS"))) {
            out.add(new Service("Redis", "Cache", "REDIS / UPSTASH variables", List.of(
                    "Redis keeps fast key-value data (sessions, caches, rate limits) in memory; Upstash offers it over HTTP for serverless apps.")));
        }
        return out;
    }

    // =============================================================================================== dependencies

    private static final Pattern TS_IMPORT = Pattern.compile("(?:import|export)\\s+(?:type\\s+)?(?:[\\w*{}\\s,]+\\s+from\\s+)?['\"]([^'\"]+)['\"]|require\\(\\s*['\"]([^'\"]+)['\"]\\s*\\)|import\\(\\s*['\"]([^'\"]+)['\"]\\s*\\)");

    /** path -> project files it uses (imports for TS/JS, referenced class names for Java). */
    static Map<String, Set<String>> dependencies(List<Source> sources, Map<String, Source> byPath) {
        Map<String, Set<String>> out = new LinkedHashMap<>();
        Map<String, String> javaClasses = new HashMap<>();
        for (Source s : sources) {
            if (s.path().endsWith(".java") || s.path().endsWith(".kt")) {
                javaClasses.putIfAbsent(fileName(s.path()).replaceFirst("\\.(java|kt)$", ""), s.path());
            }
        }
        for (Source s : sources) {
            Set<String> uses = new TreeSet<>();
            if (s.path().endsWith(".java") || s.path().endsWith(".kt")) {
                for (String name : JavaText.identifiers(s.content())) {
                    String target = javaClasses.get(name);
                    if (target != null && !target.equals(s.path())) {
                        uses.add(target);
                    }
                }
            } else if (s.path().matches(".*\\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte)$")) {
                Matcher m = TS_IMPORT.matcher(s.content());
                while (m.find()) {
                    String spec = m.group(1) != null ? m.group(1) : m.group(2) != null ? m.group(2) : m.group(3);
                    String target = resolveImport(s.path(), spec, byPath.keySet());
                    if (target != null && !target.equals(s.path())) {
                        uses.add(target);
                    }
                }
            } else if (s.path().endsWith(".html")) {
                Matcher m = Pattern.compile("(?:src|href)\\s*=\\s*[\"']([^\"':]+\\.(?:js|css|ts))[\"']").matcher(s.content());
                while (m.find()) {
                    String target = resolveImport(s.path(), m.group(1).startsWith("/") ? m.group(1).substring(1) : "./" + m.group(1).replaceFirst("^\\./", ""), byPath.keySet());
                    if (target != null) {
                        uses.add(target);
                    }
                }
            }
            out.put(s.path(), uses);
        }
        return out;
    }

    static String resolveImport(String from, String spec, Collection<String> paths) {
        if (spec == null) {
            return null;
        }
        String base;
        if (spec.startsWith("./") || spec.startsWith("../")) {
            String dir = from.contains("/") ? from.substring(0, from.lastIndexOf('/')) : "";
            base = normalize(dir.isEmpty() ? spec : dir + "/" + spec);
        } else if (spec.startsWith("@/") || spec.startsWith("~/")) {
            String rest = spec.substring(2);
            String root = from.contains("src/") ? from.substring(0, from.indexOf("src/") + 4) : "";
            String found = tryExtensions(root + rest, paths);
            return found != null ? found : tryExtensions(rest, paths);
        } else {
            return null; // a package from node_modules
        }
        return tryExtensions(base, paths);
    }

    private static String tryExtensions(String base, Collection<String> paths) {
        String stripped = base.replaceFirst("\\.(js|jsx|mjs|cjs)$", "");
        for (String candidate : new String[] {base, stripped + ".ts", stripped + ".tsx", stripped + ".js", stripped + ".jsx",
                stripped + ".mjs", stripped + ".vue", stripped + ".svelte", stripped + "/index.ts", stripped + "/index.tsx",
                stripped + "/index.js", stripped + "/index.jsx"}) {
            if (paths.contains(candidate)) {
                return candidate;
            }
        }
        return null;
    }

    private static String normalize(String path) {
        List<String> parts = new ArrayList<>();
        for (String p : path.split("/")) {
            if (p.isEmpty() || p.equals(".")) {
                continue;
            }
            if (p.equals("..")) {
                if (!parts.isEmpty()) {
                    parts.remove(parts.size() - 1);
                }
            } else {
                parts.add(p);
            }
        }
        return String.join("/", parts);
    }

    // =============================================================================================== files

    private static final Pattern TS_FUNCTION = Pattern.compile("(?m)^\\s*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s+(\\w+)|^\\s*(?:export\\s+)?const\\s+(\\w+)\\s*(?::[^=]+)?=\\s*(?:async\\s*)?(?:\\([^)]*\\)|\\w+)\\s*=>");
    private static final Pattern JAVA_METHOD = Pattern.compile("(?m)^\\s+(?:@\\w+(?:\\([^)]*\\))?\\s+)*(?:public|protected)\\s+(?:static\\s+)?(?:<[^>]+>\\s+)?[\\w<>\\[\\], ?]+\\s+(\\w+)\\s*\\(");

    static List<FileInfo> fileInfos(List<Source> sources, ProjectStack stack, List<Endpoint> endpoints, List<ApiCall> calls,
                                    List<AiUse> ai, Database db, Map<String, Set<String>> uses) {
        Set<String> aiFiles = new HashSet<>();
        ai.forEach(a -> aiFiles.add(a.file()));
        Map<String, List<Table>> tablesByFile = new HashMap<>();
        db.tables().forEach(t -> tablesByFile.computeIfAbsent(t.file(), k -> new ArrayList<>()).add(t));
        List<FileInfo> out = new ArrayList<>();
        for (Source s : sources) {
            String section = section(s, aiFiles);
            out.add(new FileInfo(s.id(), s.path(), s.layer().label(stack), section,
                    summary(s, stack, endpoints, calls, tablesByFile.getOrDefault(s.path(), List.of()), aiFiles.contains(s.path())),
                    List.copyOf(uses.getOrDefault(s.path(), Set.of()))));
        }
        return out;
    }

    private static String section(Source s, Set<String> aiFiles) {
        if (aiFiles.contains(s.path())) {
            return "AI";
        }
        return switch (s.layer()) {
            case BUILD, CONFIG, INFRA, DOCS, OTHER -> "SETUP";
            case MIGRATION, REPOSITORY -> "DATABASE";
            case DOMAIN -> s.path().endsWith(".java") && JPA_ENTITY.matcher(s.content()).find()
                    || s.path().endsWith(".prisma") ? "DATABASE" : "BACKEND";
            case FRONTEND, UI_COMPONENT, UI_PAGE -> "FRONTEND";
            default -> "BACKEND";
        };
    }

    static String summary(Source s, ProjectStack stack, List<Endpoint> endpoints, List<ApiCall> calls, List<Table> tables, boolean ai) {
        String c = s.content();
        String name = fileName(s.path());
        List<Endpoint> mine = endpoints.stream().filter(e -> e.file().equals(s.path())).toList();
        List<ApiCall> myCalls = calls.stream().filter(a -> a.file().equals(s.path())).toList();
        StringBuilder out = new StringBuilder();

        if (!tables.isEmpty()) {
            out.append(tables.size() == 1 ? "Defines the " + tables.get(0).name() + " table (" + tables.get(0).columns().size() + " columns)"
                    : "Defines " + tables.size() + " tables: " + String.join(", ", tables.stream().map(Table::name).limit(6).toList()));
        } else if (!mine.isEmpty()) {
            out.append("Answers ").append(mine.size()).append(mine.size() == 1 ? " request: " : " requests: ")
                    .append(String.join(", ", mine.stream().limit(5).map(e -> e.method() + " " + e.path()).toList()))
                    .append(mine.size() > 5 ? "..." : "");
        } else if (name.equals("package.json")) {
            out.append("Lists the npm packages the project needs and its scripts (dev, build, start)");
        } else if (name.equals("pom.xml") || name.startsWith("build.gradle")) {
            out.append("Declares the Java version and every library (dependency) the project uses");
        } else if (FileClassifier.isEnvFile(name)) {
            out.append(FileClassifier.isExampleEnv(name) ? "Template of the environment variables the app needs, with the values left empty"
                    : "Real environment variables (secrets) - should never be pushed to GitHub");
        } else if (name.equals(".gitignore")) {
            out.append("Tells git which files never to commit (secrets, dependencies, build output)");
        } else if (name.startsWith("Dockerfile")) {
            out.append("Recipe for building a container image of the app");
        } else if (name.startsWith("application") && (name.endsWith(".yml") || name.endsWith(".yaml") || name.endsWith(".properties"))) {
            out.append("Spring Boot settings: database URL, server port and feature switches");
        } else if (name.startsWith("tsconfig")) {
            out.append("TypeScript compiler settings: how strict type checking is and where files live");
        } else if (name.endsWith(".md")) {
            out.append("Documentation");
        } else if (s.path().endsWith(".java")) {
            Matcher cls = JAVA_CLASS.matcher(c);
            String cn = cls.find() ? cls.group(1) : name;
            List<String> methods = names(JAVA_METHOD, c, 4);
            String role = switch (s.layer()) {
                case MAIN -> "Starts the application (the main method)";
                case DOMAIN -> c.contains("enum ") ? "An enum: a fixed set of values" : c.contains("record ") ? "A record: an immutable data holder" : "Domain class " + cn;
                case REPOSITORY -> "Data access for " + cn.replace("Repository", "") + ": methods here become SQL queries";
                case SERVICE -> "Business logic in " + cn;
                case SECURITY -> "Security setup in " + cn;
                case SPRING_CONFIG -> "Configuration class " + cn + " that creates extra Spring beans";
                case EXCEPTION -> "Error handling in " + cn;
                case DTO -> "Request/response shape " + cn;
                case TEST -> "Tests for " + cn.replace("Test", "");
                default -> "Class " + cn;
            };
            out.append(role);
            if (!methods.isEmpty() && s.layer() != FileLayer.MAIN) {
                out.append(" - methods: ").append(String.join(", ", methods));
            }
        } else if (s.path().matches(".*\\.(ts|tsx|js|jsx|mjs|cjs)$")) {
            List<String> fns = names(TS_FUNCTION, c, 4);
            String role = switch (s.layer()) {
                case UI_PAGE -> "Page" + (stack == ProjectStack.NEXTJS ? " at " + nextRoute(s.path()) : "");
                case UI_COMPONENT -> c.contains("use client") ? "Client component (runs in the browser)" : "React component";
                case MAIN -> "Starts the server: creates the app, adds middleware and routes, listens on a port";
                case REPOSITORY -> "Talks to the database";
                case SECURITY -> "Runs before requests reach the routes (auth, CORS, middleware)";
                case DOMAIN -> "Types, models or validation schemas";
                case TEST -> "Tests";
                case SERVICE -> c.contains("use server") ? "Server actions (functions the browser can call directly)" : "Helper and business logic";
                default -> s.layer().label(stack);
            };
            out.append(role);
            if (!fns.isEmpty()) {
                out.append(" - ").append(String.join(", ", fns));
            }
        } else if (name.endsWith(".css") || name.endsWith(".scss")) {
            out.append("Styles");
        } else if (name.endsWith(".html")) {
            out.append("An HTML page the browser loads");
        } else {
            out.append(s.layer().label(stack));
        }
        if (!myCalls.isEmpty()) {
            out.append("; calls ").append(String.join(", ", myCalls.stream().map(a -> a.method() + " " + a.url()).distinct().limit(4).toList()));
        }
        if (ai) {
            out.append("; uses an AI model");
        }
        return out.toString();
    }

    // =============================================================================================== architecture

    private static final int MAX_NODES_PER_TIER = 36;

    static Architecture architecture(List<Source> sources, ProjectStack stack, Map<String, Set<String>> uses,
                                     List<ApiCall> calls, Database db, List<AiUse> ai) {
        String[][] tierDefs = {
                {"client", "Browser / UI", "Pages and components the user sees"},
                {"api", "API layer", "Entry point, routes and middleware that receive HTTP requests"},
                {"logic", "Business logic", "Services and helpers that decide what happens"},
                {"data", "Data access", "Entities, repositories and queries that read and write the database"},
                {"db", "Database", db.engine() == null ? "Tables" : db.engine() + " tables"},
                {"external", "External services", "AI models and other APIs the server calls"}};
        Map<String, List<Node>> nodes = new LinkedHashMap<>();
        for (String[] t : tierDefs) {
            nodes.put(t[0], new ArrayList<>());
        }
        Map<String, String> tierOf = new HashMap<>();
        for (Source s : sources) {
            String tier = switch (s.layer()) {
                case UI_PAGE, UI_COMPONENT, FRONTEND -> "client";
                case CONTROLLER, SECURITY, MAIN -> "api";
                case SERVICE, DTO, EXCEPTION, SPRING_CONFIG -> "logic";
                case REPOSITORY, DOMAIN, MIGRATION -> "data";
                default -> null;
            };
            if (tier == null || s.path().endsWith(".css") || s.path().endsWith(".scss")) {
                continue;
            }
            tierOf.put(s.path(), tier);
            nodes.get(tier).add(new Node(s.path(), shortName(s.path()), s.path(), s.layer().name()));
        }
        List<Edge> edges = new ArrayList<>();
        uses.forEach((from, targets) -> {
            if (tierOf.containsKey(from)) {
                targets.stream().filter(tierOf::containsKey).forEach(to -> edges.add(new Edge(from, to, "import")));
            }
        });
        for (ApiCall c : calls) {
            if (c.endpointFile() != null && tierOf.containsKey(c.file()) && tierOf.containsKey(c.endpointFile())) {
                edges.add(new Edge(c.file(), c.endpointFile(), "http"));
            }
        }
        for (Table t : db.tables()) {
            String id = "table:" + t.name();
            nodes.get("db").add(new Node(id, t.name(), t.file(), "TABLE"));
            if (tierOf.containsKey(t.file())) {
                edges.add(new Edge(t.file(), id, "sql"));
            }
        }
        for (DbObject o : db.objects()) {
            if (o.kind().equals("FUNCTION")) {
                nodes.get("db").add(new Node("fn:" + o.name(), o.name() + "()", o.file(), "FUNCTION"));
            }
        }
        Set<String> dbIds = new HashSet<>();
        nodes.get("db").forEach(n -> dbIds.add(n.id()));
        for (ApiCall c : calls) {
            String target = c.method().equals("TABLE") ? "table:" + c.url().toLowerCase(Locale.ROOT)
                    : c.method().equals("RPC") ? "fn:" + c.url().replace("()", "") : null;
            if (target != null && dbIds.contains(target) && tierOf.containsKey(c.file())) {
                edges.add(new Edge(c.file(), target, "sql"));
            }
        }
        for (Relation r : db.relations()) {
            edges.add(new Edge("table:" + r.from(), "table:" + r.to(), "fk"));
        }
        Set<String> providers = new LinkedHashSet<>();
        for (AiUse a : ai) {
            String id = "ext:" + a.provider();
            if (providers.add(a.provider())) {
                nodes.get("external").add(new Node(id, a.provider(), null, "AI"));
            }
            if (tierOf.containsKey(a.file())) {
                edges.add(new Edge(a.file(), id, "external"));
            }
        }
        // Keep the busiest nodes when a tier is huge, so the map stays readable.
        Map<String, Integer> degree = new HashMap<>();
        edges.forEach(e -> {
            degree.merge(e.from(), 1, Integer::sum);
            degree.merge(e.to(), 1, Integer::sum);
        });
        Set<String> kept = new HashSet<>();
        List<Tier> tiers = new ArrayList<>();
        for (String[] t : tierDefs) {
            List<Node> list = new ArrayList<>(nodes.get(t[0]));
            if (list.size() > MAX_NODES_PER_TIER) {
                list.sort(Comparator.comparing((Node n) -> -degree.getOrDefault(n.id(), 0)).thenComparing(Node::label));
                list = new ArrayList<>(list.subList(0, MAX_NODES_PER_TIER));
            }
            list.sort(Comparator.comparing(Node::label, String.CASE_INSENSITIVE_ORDER));
            list.forEach(n -> kept.add(n.id()));
            if (!list.isEmpty()) {
                tiers.add(new Tier(t[0], t[1], t[2], list));
            }
        }
        List<Edge> keptEdges = edges.stream().filter(e -> kept.contains(e.from()) && kept.contains(e.to())).distinct().toList();
        return new Architecture(tiers, keptEdges);
    }

    // =============================================================================================== helpers

    static String fileName(String path) {
        int slash = path.lastIndexOf('/');
        return slash >= 0 ? path.substring(slash + 1) : path;
    }

    private static String language(String path) {
        String name = fileName(path).toLowerCase(Locale.ROOT);
        int dot = name.lastIndexOf('.');
        String ext = dot >= 0 ? name.substring(dot + 1) : name;
        return switch (ext) {
            case "java" -> "Java";
            case "dart" -> "Dart (Flutter)";
            case "kt", "kts" -> "Kotlin";
            case "ts", "tsx" -> "TypeScript";
            case "js", "jsx", "mjs", "cjs" -> "JavaScript";
            case "sql" -> "SQL";
            case "prisma" -> "Prisma";
            case "css", "scss" -> "CSS";
            case "html" -> "HTML";
            case "yml", "yaml", "properties", "toml", "json", "xml", "env", "example" -> "Config";
            case "md" -> "Markdown";
            default -> "Other";
        };
    }

    private static String joinedManifests(List<Source> sources) {
        StringBuilder b = new StringBuilder();
        for (Source s : sources) {
            String n = fileName(s.path());
            if (n.equals("package.json") || n.equals("pom.xml") || n.startsWith("build.gradle") || n.startsWith("application")
                    || FileClassifier.isExampleEnv(n) || n.endsWith(".prisma")) {
                b.append(s.content()).append('\n');
            }
        }
        return b.toString();
    }

    private static String engineName(String prismaProvider) {
        return switch (prismaProvider) {
            case "postgresql", "cockroachdb" -> "PostgreSQL";
            case "mysql" -> "MySQL";
            case "sqlite" -> "SQLite";
            case "mongodb" -> "MongoDB";
            case "sqlserver" -> "SQL Server";
            default -> prismaProvider;
        };
    }

    private static String refTarget(String line) {
        Matcher m = Pattern.compile("references\\(\\s*\\(\\)\\s*=>\\s*(\\w+)\\.").matcher(line);
        return m.find() ? m.group(1) : null;
    }

    private static String stripSqlComments(String sql) {
        return sql.replaceAll("(?s)/\\*.*?\\*/", " ").replaceAll("--[^\\n]*", " ");
    }


    private static int matchingParen(String s, int open) {
        int depth = 0;
        for (int i = open; i < s.length(); i++) {
            char ch = s.charAt(i);
            if (ch == '(') {
                depth++;
            } else if (ch == ')' && --depth == 0) {
                return i;
            }
        }
        return -1;
    }

    private static List<String> splitTopLevel(String body) {
        List<String> parts = new ArrayList<>();
        int depth = 0;
        StringBuilder cur = new StringBuilder();
        for (char ch : body.toCharArray()) {
            if (ch == '(') {
                depth++;
            } else if (ch == ')') {
                depth--;
            }
            if (ch == ',' && depth == 0) {
                parts.add(cur.toString());
                cur.setLength(0);
            } else {
                cur.append(ch);
            }
        }
        if (!cur.toString().isBlank()) {
            parts.add(cur.toString());
        }
        return parts;
    }

    private static String snake(String camel) {
        String base = camel.replaceAll("<.*", "");
        return base.replaceAll("([a-z0-9])([A-Z])", "$1_$2").toLowerCase(Locale.ROOT);
    }

    private static int indexOfClass(String c) {
        Matcher m = Pattern.compile("\\b(class|record|interface)\\s+\\w+").matcher(c);
        return m.find() ? m.start() : 0;
    }

    private static String mappingPath(String args) {
        Matcher m = MAPPING_PATH.matcher(args);
        return m.find() ? m.group(1) : "";
    }

    private static String requestMethod(String args) {
        Matcher m = Pattern.compile("RequestMethod\\.(\\w+)").matcher(args);
        return m.find() ? m.group(1) : "ANY";
    }

    private static String joinPath(String a, String b) {
        String joined = ("/" + (a == null ? "" : a) + "/" + (b == null ? "" : b)).replaceAll("/+", "/");
        return joined.length() > 1 && joined.endsWith("/") ? joined.substring(0, joined.length() - 1) : joined;
    }

    private static String handlerAfter(String c, int from) {
        String rest = c.substring(from, Math.min(c.length(), from + 160));
        Matcher m = Pattern.compile(",\\s*(?:[\\w.]+\\s*,\\s*)*([\\w.]+)\\s*\\)").matcher(rest);
        if (m.find() && !rest.substring(0, m.start()).contains("=>")) {
            return m.group(1);
        }
        return "inline handler";
    }

    /** /api/tasks/{id}, /api/tasks/:id, /api/tasks/[id] and /api/tasks/${id} all match. */
    static boolean samePath(String endpoint, String call) {
        String[] a = endpoint.replaceAll("\\?.*", "").split("/");
        String[] b = call.replaceAll("\\?.*", "").replaceAll("/+$", "").split("/");
        if (a.length != b.length) {
            return false;
        }
        for (int i = 0; i < a.length; i++) {
            if (isParam(a[i]) || isParam(b[i])) {
                continue;
            }
            if (!a[i].equalsIgnoreCase(b[i])) {
                return false;
            }
        }
        return true;
    }

    private static boolean isParam(String seg) {
        return seg.startsWith(":") || seg.startsWith("{") || seg.startsWith("[") || seg.contains("${") || seg.equals("*");
    }

    private static List<String> names(Pattern p, String c, int limit) {
        Set<String> out = new LinkedHashSet<>();
        Matcher m = p.matcher(c);
        while (m.find() && out.size() < limit) {
            for (int g = 1; g <= m.groupCount(); g++) {
                if (m.group(g) != null) {
                    out.add(m.group(g));
                    break;
                }
            }
        }
        return List.copyOf(out);
    }

    private static String nextRoute(String path) {
        String r = path.replaceFirst("^(.*/)?src/", "").replaceFirst("^app", "").replaceFirst("/(page|layout)\\.(tsx|jsx|js|ts)$", "")
                .replaceAll("\\([^)]*\\)/?", "");
        return r.isEmpty() ? "/" : r;
    }

    private static String shortName(String path) {
        String name = fileName(path);
        if (name.matches("(page|layout|route|index)\\.(tsx|ts|jsx|js)")) {
            String parent = path.contains("/") ? path.substring(0, path.lastIndexOf('/')) : "";
            return fileName(parent) + "/" + name;
        }
        return name;
    }
}
