package com.backendprinciple.playground.lab;

import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Decides a file's language and {@link FileLayer} from its path and content (cheap heuristics, no parsing). */
public final class FileClassifier {

    private static final Map<String, String> LANGUAGE_BY_EXTENSION = Map.ofEntries(
            Map.entry("java", "java"), Map.entry("dart", "dart"), Map.entry("kt", "kotlin"), Map.entry("xml", "xml"),
            Map.entry("yml", "yaml"), Map.entry("yaml", "yaml"), Map.entry("properties", "properties"),
            Map.entry("sql", "sql"), Map.entry("gradle", "groovy"), Map.entry("kts", "kotlin"),
            Map.entry("md", "markdown"), Map.entry("json", "json"), Map.entry("http", "http"),
            Map.entry("html", "html"), Map.entry("css", "css"), Map.entry("js", "javascript"),
            Map.entry("ts", "typescript"), Map.entry("tsx", "typescript"), Map.entry("jsx", "javascript"), Map.entry("sh", "shell"), Map.entry("env", "properties"),
            Map.entry("txt", "text"), Map.entry("conf", "text"), Map.entry("toml", "text"),
            Map.entry("prisma", "prisma"), Map.entry("mjs", "javascript"), Map.entry("cjs", "javascript"));

    /** An annotation counts where it stands above the code, not where a comment or a text mentions it. */
    private static final String USED = "(?m)^\\s*(?:@\\w+(?:\\([^)\\n]*\\))?[ \\t]+)*";
    private static final Pattern ENTITY = Pattern.compile(USED + "@(Entity|Embeddable|MappedSuperclass|Document)\\b");
    private static final Pattern REPOSITORY = Pattern.compile(USED + "@Repository\\b|(?:extends\\s+|interface\\s+\\w+\\s*:\\s*)(Jpa|Crud|PagingAndSorting|Mongo|ListCrud)Repository");
    private static final Pattern CONTROLLER = Pattern.compile(USED + "@(RestController|Controller)\\b");
    private static final Pattern ADVICE = Pattern.compile(USED + "@(RestControllerAdvice|ControllerAdvice)\\b|class\\s+\\w+\\s+extends\\s+\\w*(Runtime)?Exception\\b");
    private static final Pattern SERVICE = Pattern.compile(USED + "@Service\\b");
    private static final Pattern SECURITY = Pattern.compile("@EnableWebSecurity\\b|SecurityFilterChain|OncePerRequestFilter|UserDetailsService|Jwt");
    private static final Pattern CONFIGURATION = Pattern.compile(USED + "@(Configuration|ConfigurationProperties)\\b");
    private static final Pattern MAIN = Pattern.compile("@SpringBootApplication\\b|public\\s+static\\s+void\\s+main\\s*\\(");
    private static final Pattern RECORD_OR_ENUM = Pattern.compile("\\b(public\\s+)?(enum|record)\\s+\\w+");

    /** The first type of the file, so that a small record inside a helper class does not count. */
    private static final Pattern FIRST_TYPE = Pattern.compile("(?m)^\\s*(?:(?:public|final|sealed|abstract|open|internal|private)\\s+)*(data\\s+class|record|class|interface|enum|object)\\s+\\w+");

    private FileClassifier() {
    }

    /** Finds an annotation such as Entity where it is really used, not where a comment or a text mentions it. */
    public static Pattern used(String annotation) {
        return Pattern.compile(USED + "@" + annotation + "\\b");
    }

    public static boolean isSupported(String path) {
        String name = fileName(path);
        return LANGUAGE_BY_EXTENSION.containsKey(extension(name)) || isSpecialName(name);
    }

    public static String language(String path) {
        String name = fileName(path);
        if (name.equals("Dockerfile") || name.startsWith("Dockerfile.")) {
            return "dockerfile";
        }
        if (name.equals("Makefile")) {
            return "makefile";
        }
        if (name.equals(".gitignore") || name.equals(".dockerignore")) {
            return "text";
        }
        if (name.startsWith(".env")) {
            return "properties";
        }
        return LANGUAGE_BY_EXTENSION.getOrDefault(extension(name), "text");
    }

    public static FileLayer layer(String path, String content, ProjectStack stack) {
        return switch (stack) {
            case SPRING, JAVA, OTHER -> layer(path, content);
            case NODE -> nodeLayer(path, content);
            default -> nextLayer(path, content); // Next.js, React and plain web share the JS layer rules
        };
    }

    private static final Pattern SERVER_START = Pattern.compile("\\.listen\\s*\\(|createServer\\(|NestFactory\\.create|serve\\(\\{");
    private static final Pattern ROUTE_DEFINITION = Pattern.compile("\\b(app|router|server)\\.(get|post|put|patch|delete)\\s*\\(|Router\\(\\)|@(Get|Post|Put|Patch|Delete|Controller)\\(");
    private static final Pattern MODEL = Pattern.compile("new\\s+(mongoose\\.)?Schema\\(|mongoose\\.model\\(|sequelize\\.define\\(|@Entity\\(|pgTable\\(");

    /**
     * Node.js APIs (Express, Fastify, NestJS...), often next to a React client in the same repo: files under
     * client/, frontend/ or web/ use the frontend rules, the rest follows the usual folders of a Node backend.
     */
    static FileLayer nodeLayer(String path, String content) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.matches("(.*/)?(client|frontend|web|ui)/.*")) {
            FileLayer f = nextLayer(path, content);
            return f == FileLayer.BUILD || f == FileLayer.CONFIG || f == FileLayer.INFRA || f == FileLayer.DOCS || f == FileLayer.TEST
                    ? f : f.track() == FileLayer.Track.FRONTEND ? f : FileLayer.UI_COMPONENT;
        }
        FileLayer base = nextLayer(path, content);
        if (base == FileLayer.BUILD || base == FileLayer.CONFIG || base == FileLayer.MIGRATION || base == FileLayer.TEST
                || base == FileLayer.INFRA || base == FileLayer.DOCS) {
            return base;
        }
        boolean code = p.matches(".*\\.(ts|js|mjs|cjs)$");
        if (!code) {
            return base;
        }
        if (p.matches("(.*/)?(routes?|controllers?|api)/.*") || ROUTE_DEFINITION.matcher(content).find() && !SERVER_START.matcher(content).find()) {
            return FileLayer.CONTROLLER;
        }
        if (p.matches("(.*/)?(server|index|app|main)\\.(ts|js|mjs|cjs)") && SERVER_START.matcher(content).find()) {
            return FileLayer.MAIN;
        }
        if (p.matches("(.*/)?(middlewares?|auth)/.*") || p.contains("middleware")) {
            return FileLayer.SECURITY;
        }
        if (p.matches("(.*/)?(models?|entities|schemas?)/.*") || MODEL.matcher(content).find()) {
            return FileLayer.DOMAIN;
        }
        if (p.matches("(.*/)?(repositories|repository|db|database|dao)/.*") || DATA_ACCESS.matcher(content).find()) {
            return FileLayer.REPOSITORY;
        }
        if (p.matches("(.*/)?(config)/.*")) {
            return FileLayer.SPRING_CONFIG;
        }
        if (p.matches("(.*/)?(types|dto|dtos|validators?)/.*") || p.endsWith(".d.ts")) {
            return FileLayer.DOMAIN;
        }
        return FileLayer.SERVICE;
    }

    private static final Pattern USE_SERVER = Pattern.compile("\\A(\\s|//[^\\n]*\\n|/\\*.*?\\*/)*['\"]use server['\"]", Pattern.DOTALL);
    private static final Pattern DATA_ACCESS = Pattern.compile("new PrismaClient|\\bprisma\\.\\w+\\.(find|create|update|delete|upsert|count|aggregate)|drizzle\\(|\\bdb\\.(select|insert|update|delete)\\(");
    private static final Pattern ZOD = Pattern.compile("\\bz\\.(object|string|enum|array|number)\\(");

    /** Where an app starts inside its repository: "src/", "web/", "apps/shop/src/" ... The rules below look at what follows. */
    private static final Pattern APP_ROOT = Pattern.compile("^(?:(?:apps|packages)/[^/]+/|(?:web|client|frontend|ui|www|site)/)?(?:src/)?");

    /**
     * Next.js (App Router, Prisma/Drizzle) layers, in build order: setup -> env -> schema -> types ->
     * data access -> server logic -> proxy/auth -> API routes | styles -> components -> pages.
     */
    static FileLayer nextLayer(String path, String content) {
        String p = path.toLowerCase(Locale.ROOT);
        String name = fileName(p);
        String base = name.replaceFirst("\\.[^.]+$", ""); // next.config.ts -> next.config
        boolean code = p.matches(".*\\.(ts|tsx|js|jsx|mjs|cjs)$");

        if (name.equals("package.json") || base.equals("next.config") || name.startsWith("tsconfig")
                || base.equals("tailwind.config") || base.equals("postcss.config") || base.equals("eslint.config")
                || name.startsWith(".eslintrc") || base.equals("prisma.config") || base.equals("drizzle.config")
                || base.equals("vitest.config") || base.equals("jest.config") || name.equals("components.json")) {
            return FileLayer.BUILD;
        }
        if (name.startsWith(".env")) {
            return FileLayer.CONFIG;
        }
        if (name.endsWith(".prisma") || p.contains("prisma/migrations/") || name.endsWith(".sql")
                || p.matches("(.*/)?(db|drizzle)/schema\\.(ts|js)")) {
            return FileLayer.MIGRATION;
        }
        if (p.matches(".*\\.(test|spec)\\.(ts|tsx|js|jsx)$") || p.contains("__tests__/") || p.startsWith("e2e/")
                || p.startsWith("tests/")) {
            return FileLayer.TEST;
        }
        if (name.startsWith("dockerfile") || name.startsWith("docker-compose") || p.startsWith(".github/")
                || name.equals(".dockerignore") || name.equals("vercel.json")) {
            return FileLayer.INFRA;
        }
        if (name.endsWith(".md")) {
            return FileLayer.DOCS;
        }
        String route = APP_ROOT.matcher(p).replaceFirst("");
        if (route.matches("app/api/.*route\\.(ts|js)") || route.startsWith("pages/api/")) {
            return FileLayer.CONTROLLER;
        }
        if (route.matches("(proxy|middleware)\\.(ts|js)") || base.equals("auth") || base.equals("auth.config")
                || route.startsWith("lib/auth")) {
            return FileLayer.SECURITY;
        }
        if (code && USE_SERVER.matcher(content).find() || base.equals("actions") || route.contains("/actions/")) {
            return FileLayer.SERVICE;
        }
        if (name.endsWith(".css") || name.endsWith(".scss") || route.startsWith("public/")) {
            return FileLayer.FRONTEND;
        }
        if (route.matches("app/(.*/)?(page|layout|loading|error|not-found|template|default|global-error)\\.(tsx|jsx|js|ts)")
                || route.startsWith("pages/")) {
            return FileLayer.UI_PAGE;
        }
        if (name.endsWith(".tsx") || name.endsWith(".jsx") || route.startsWith("components/") || route.startsWith("hooks/")) {
            return FileLayer.UI_COMPONENT;
        }
        if (code && DATA_ACCESS.matcher(content).find()) {
            return FileLayer.REPOSITORY;
        }
        if (route.startsWith("types/") || name.endsWith(".d.ts") || code && ZOD.matcher(content).find()) {
            return FileLayer.DOMAIN;
        }
        if (code) {
            return FileLayer.SERVICE; // lib/ helpers and other server-side code
        }
        return FileLayer.OTHER;
    }

    public static FileLayer layer(String path, String content) {
        String p = path.toLowerCase(Locale.ROOT);
        String name = fileName(path);
        String lowerName = name.toLowerCase(Locale.ROOT);

        if (lowerName.equals("pom.xml") || lowerName.startsWith("build.gradle") || lowerName.startsWith("settings.gradle")) {
            return FileLayer.BUILD;
        }
        if (p.startsWith("src/test/") || p.contains("/src/test/")) {
            return FileLayer.TEST;
        }
        if (lowerName.startsWith("dockerfile") || lowerName.startsWith("docker-compose") || lowerName.startsWith("compose.")
                || p.startsWith(".github/") || p.startsWith("k8s/") || p.startsWith("deploy/") || lowerName.equals(".dockerignore")) {
            return FileLayer.INFRA;
        }
        if (lowerName.endsWith(".md")) {
            return FileLayer.DOCS;
        }
        if (lowerName.endsWith(".sql")) {
            return FileLayer.MIGRATION;
        }
        if (lowerName.startsWith("application") && (lowerName.endsWith(".yml") || lowerName.endsWith(".yaml")
                || lowerName.endsWith(".properties")) || lowerName.equals(".env.example")) {
            return FileLayer.CONFIG;
        }
        if (p.startsWith("frontend/") || p.contains("/static/") || p.contains("/templates/")
                || lowerName.endsWith(".html") || lowerName.endsWith(".css") || lowerName.endsWith(".js")
                || lowerName.endsWith(".jsx") || lowerName.endsWith(".ts") || lowerName.endsWith(".tsx")) {
            return FileLayer.FRONTEND;
        }
        if (!lowerName.endsWith(".java") && !lowerName.endsWith(".kt")) {
            return p.contains("/resources/") ? FileLayer.CONFIG : FileLayer.OTHER;
        }

        // Java/Kotlin source: annotations are the most reliable signal, package names second.
        // (Kotlin starts with runApplication, so the annotation alone is enough.)
        if (MAIN.matcher(content).find() && (content.contains("SpringApplication") || content.contains("@SpringBootApplication"))) {
            return FileLayer.MAIN;
        }
        if (CONTROLLER.matcher(content).find()) {
            return FileLayer.CONTROLLER;
        }
        if (ADVICE.matcher(content).find() || p.contains("/exception/") || p.contains("/error/")) {
            return FileLayer.EXCEPTION;
        }
        if (ENTITY.matcher(content).find()) {
            return FileLayer.DOMAIN;
        }
        if (REPOSITORY.matcher(content).find()) {
            return FileLayer.REPOSITORY;
        }
        if (p.contains("/security/") || p.contains("/auth/") && SECURITY.matcher(content).find()) {
            return FileLayer.SECURITY;
        }
        if (SERVICE.matcher(content).find()) {
            return FileLayer.SERVICE;
        }
        if (SECURITY.matcher(content).find() && CONFIGURATION.matcher(content).find()) {
            return FileLayer.SECURITY;
        }
        if (CONFIGURATION.matcher(content).find() || p.contains("/config/")) {
            return FileLayer.SPRING_CONFIG;
        }
        if (p.contains("/dto/") || lowerName.matches(".*(request|response|dto)\\.(java|kt)")) {
            return FileLayer.DTO;
        }
        if (p.contains("/entity/") || p.contains("/model/") || p.contains("/domain/")
                || RECORD_OR_ENUM.matcher(content).find() && content.contains("enum ")) {
            return FileLayer.DOMAIN;
        }
        if (p.contains("/repository/")) {
            return FileLayer.REPOSITORY;
        }
        if (p.contains("/service/")) {
            return FileLayer.SERVICE;
        }
        if (p.contains("/controller/") || p.contains("/web/")) {
            return FileLayer.CONTROLLER;
        }
        Matcher type = FIRST_TYPE.matcher(content);
        if (type.find() && (type.group(1).equals("record") || type.group(1).startsWith("data"))) {
            return FileLayer.DTO; // it only carries values
        }
        return FileLayer.SERVICE; // plain helper classes usually sit with business logic
    }

    /** .env, .env.local, prod.env ... */
    public static boolean isEnvFile(String name) {
        return name.equals(".env") || name.startsWith(".env.") || name.endsWith(".env");
    }

    /** .env.example and friends: committed on purpose, with placeholder values. */
    public static boolean isExampleEnv(String name) {
        return name.matches("(?i).*\\.(example|sample|template|dist|defaults)$") || name.contains("example");
    }

    public static String fileName(String path) {
        int slash = path.lastIndexOf('/');
        return slash >= 0 ? path.substring(slash + 1) : path;
    }

    private static String extension(String name) {
        int dot = name.lastIndexOf('.');
        return dot >= 0 ? name.substring(dot + 1).toLowerCase(Locale.ROOT) : "";
    }

    private static boolean isSpecialName(String name) {
        return name.equals("Dockerfile") || name.startsWith("Dockerfile.") || name.equals("Makefile")
                || name.equals(".gitignore") || name.equals(".dockerignore") || name.equals("mvnw")
                || name.equals(".env.example") || name.equals(".env.local.example");
    }
}
