package com.backendprinciple.playground.lab.insight;

import com.backendprinciple.playground.lab.FileLayer;
import com.backendprinciple.playground.lab.ProjectStack;
import com.backendprinciple.playground.lab.insight.ProjectInsights.AiUse;
import com.backendprinciple.playground.lab.insight.ProjectInsights.ApiCall;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Database;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Endpoint;
import com.backendprinciple.playground.lab.insight.ProjectInsights.FileInfo;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Service;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Source;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The project explained as an idea instead of as code. Every layer gets a role from everyday life (the guard, the
 * front desk, the brain, the librarian, the storeroom), the technology that plays this role here, what comes in and
 * what goes out, and what would go wrong without it. The last part answers "it is broken, where do I look?".
 */
public final class ProjectStory {

    /**
     * @param stages the way of one request, from the screen to the database
     * @param helpers what works around it: starting up, checking, shipping
     */
    public record Story(String oneLine, List<Stage> stages, List<Stage> helpers, List<Tech> technologies, List<Fix> fixes) {
    }

    /**
     * @param nickname   the role in everyday words, e.g. "The front desk"
     * @param technology what plays that role in this project, e.g. "Spring MVC controllers"
     * @param thinking   what this layer does, without code words
     * @param techJob    how the technology does it
     * @param without    what would go wrong if the layer were missing
     */
    public record Stage(String id, String nickname, String technology, String thinking, String techJob, String receives,
                        String handsOver, String without, int fileCount, List<Part> parts) {
    }

    /** A file, table or outside service of a layer. path is null when it is not a file of the project. */
    public record Part(String name, String path, String about) {
    }

    /** @param stage the layer it mostly works in, or null */
    public record Tech(String name, String category, String what, String job, String without, String evidence, String stage) {
    }

    /** @param look layers to open first, in this order */
    public record Fix(String symptom, String meaning, List<String> look, List<String> steps) {
    }

    private static final int MAX_PARTS = 40;

    private ProjectStory() {
    }

    static Story tell(List<Source> sources, ProjectStack stack, List<FileInfo> files, List<Endpoint> endpoints,
                      List<ApiCall> calls, Database db, List<AiUse> ai, List<Service> services) {
        List<Tech> technologies = TechCatalog.detect(sources, stack);
        Teller t = new Teller(sources, stack, files, endpoints, calls, db, ai, services, technologies);
        List<Stage> stages = t.stages();
        List<Stage> helpers = t.helpers();
        return new Story(t.oneLine(stages), stages, helpers, technologies, t.fixes(stages, helpers));
    }

    private static final class Teller {
        final ProjectStack stack;
        final List<Endpoint> endpoints;
        final List<ApiCall> calls;
        final Database db;
        final List<AiUse> ai;
        final List<Service> services;
        final Set<String> tech;
        final Map<FileLayer, List<Source>> byLayer = new HashMap<>();
        final Map<String, String> summaries;
        final boolean java;
        final boolean spring;
        final boolean typescript;

        Teller(List<Source> sources, ProjectStack stack, List<FileInfo> files, List<Endpoint> endpoints, List<ApiCall> calls,
               Database db, List<AiUse> ai, List<Service> services, List<Tech> technologies) {
            this.stack = stack;
            this.endpoints = endpoints;
            this.calls = calls;
            this.db = db;
            this.ai = ai;
            this.services = services;
            this.tech = technologies.stream().map(Tech::name).collect(Collectors.toSet());
            this.java = stack == ProjectStack.SPRING || stack == ProjectStack.JAVA;
            this.spring = stack == ProjectStack.SPRING;
            sources.forEach(s -> byLayer.computeIfAbsent(s.layer(), k -> new ArrayList<>()).add(s));
            this.summaries = files.stream().collect(Collectors.toMap(FileInfo::path, FileInfo::summary, (a, b) -> a));
            this.typescript = sources.stream().anyMatch(s -> s.path().matches(".*\\.tsx?"));
        }

        // ---- the way of a request ---------------------------------------------------------------------

        List<Stage> stages() {
            List<Stage> out = new ArrayList<>();
            boolean backend = !endpoints.isEmpty() || !files(FileLayer.CONTROLLER).isEmpty() || !files(FileLayer.SERVICE).isEmpty();
            boolean database = db.engine() != null || !db.tables().isEmpty();

            List<Source> screen = files(FileLayer.UI_PAGE, FileLayer.UI_COMPONENT, FileLayer.FRONTEND);
            if (!screen.isEmpty()) {
                out.add(stage("screen", "The screen", screenTech(),
                        "What a person sees and touches: pages, buttons, forms. It shows data and notices clicks, but it does not own any data itself.",
                        screenJob(),
                        "clicks, typing and the data that comes back", "a request: \"please give me this\" or \"please save this\"",
                        "There would be nothing to click. The server could still work, but only other programs could talk to it.", screen));
            }
            List<ApiCall> http = calls.stream().filter(c -> !c.method().equals("TABLE") && !c.method().equals("RPC")).toList();
            if (!screen.isEmpty() && !http.isEmpty()) {
                Set<String> paths = http.stream().map(ApiCall::file).collect(Collectors.toCollection(LinkedHashSet::new));
                List<Part> parts = paths.stream().map(p -> part(p, http.stream().filter(c -> c.file().equals(p))
                        .map(c -> c.method() + " " + c.url()).distinct().limit(3).collect(Collectors.joining(", ")))).toList();
                out.add(new Stage("messenger", "The messenger", "HTTP requests with JSON" + (has("Axios") ? " (Axios)" : has("TanStack Query") ? " (fetch + TanStack Query)" : " (fetch)"),
                        "Carries a message from the screen to the server and brings the answer back. Screen and server are two separate programs, often on two computers, so they can only send each other text.",
                        "The browser sends an HTTP request: a verb (GET = give me, POST = save new, PUT/PATCH = change, DELETE = remove), an address like /api/tasks, and the data as JSON text.",
                        "an address, a verb and maybe data", "a status number (200 fine, 400 your mistake, 401 log in first, 404 not there, 500 server broke) and JSON",
                        "The screen could only show what was built into it. Nothing would be saved or shared between people.",
                        parts.size(), limit(parts)));
            }
            List<Source> guard = files(FileLayer.SECURITY);
            if (!guard.isEmpty()) {
                out.add(stage("guard", "The guard", spring ? (has("JSON Web Tokens") ? "Spring Security with login tokens (JWT)" : "Spring Security")
                                : java ? "Security code in Java" : "Middleware and auth helpers",
                        "Stands at the door. Before anything else happens it asks two questions: who are you, and are you allowed to do this?",
                        spring ? "Spring Security puts a chain of filters in front of every request. They read the token or cookie, work out the user, and stop the request with 401 (not logged in) or 403 (not allowed)."
                                : "Code that runs before the real handler: it checks the token or cookie and stops the request when it is not valid.",
                        "every request, before anyone else sees it", "the same request plus \"this is user X\", or a refusal",
                        "Anyone could read or delete anybody's data just by calling the right address.", guard));
            }
            List<Source> desk = files(FileLayer.CONTROLLER);
            if (!desk.isEmpty() || !endpoints.isEmpty()) {
                List<Part> parts = new ArrayList<>();
                endpoints.stream().map(Endpoint::file).distinct().forEach(p -> {
                    List<Endpoint> own = endpoints.stream().filter(e -> e.file().equals(p)).toList();
                    parts.add(part(p, own.size() + (own.size() == 1 ? " address: " : " addresses: ")
                            + own.stream().limit(3).map(e -> e.method() + " " + e.path()).collect(Collectors.joining(", "))));
                });
                desk.stream().filter(s -> parts.stream().noneMatch(p -> s.path().equals(p.path()))).forEach(s -> parts.add(part(s.path(), summary(s.path()))));
                out.add(new Stage("desk", "The front desk", deskTech(),
                        "Every address of the server has one person at the front desk. They read the message, check that the form is filled in correctly, send it to the right department and hand the answer back. They do not do the work themselves.",
                        deskJob(),
                        "a request with an address, a verb and data", "a clean, checked question for the brain; later the answer as JSON",
                        "The server would not know which code should answer which address.", parts.size(), limit(parts)));
            }
            List<Source> forms = files(FileLayer.DTO, FileLayer.EXCEPTION);
            if (!forms.isEmpty()) {
                out.add(stage("forms", "The forms", java ? "DTOs and validation (Java records)" : "Types, schemas and error classes",
                        "Printed forms with fixed boxes: which fields may come in, which fields go out, and what an error looks like. Nobody can slip in an extra field, and secrets like passwords are never printed on the way out.",
                        java ? "A DTO is a small class that only holds values. Annotations such as @NotBlank make the form reject bad input before your code runs."
                                : "Types describe the shape of the data; schemas (for example zod) check it while the program runs.",
                        "raw JSON", "neat, checked objects - or a clear error message",
                        "Database details would leak to the browser, and every method would have to check its input again.", forms));
            }
            List<Source> brain = files(FileLayer.SERVICE);
            if (!brain.isEmpty()) {
                // Only claim Spring's annotations when the project really uses them.
                boolean beans = spring && brain.stream().anyMatch(s -> s.content().contains("@Service") || s.content().contains("@Component"));
                out.add(stage("brain", "The brain", beans ? "Spring services (@Service)" : java ? "Service classes in Java"
                                : stack == ProjectStack.NEXTJS ? "Server actions and server-only functions" : "Service functions",
                        "Makes the decisions. The rules of the project live here: what is allowed, what has to happen first, what must never happen. If you want to know what this app really does, read this layer.",
                        beans ? "Spring creates one object of each @Service class and hands it to whoever needs it (dependency injection). @Transactional makes several database changes count as one: all of them happen, or none."
                                : java ? "Ordinary Java classes that the front desk calls. They combine the steps: check, load, change, save."
                                : "Plain functions that the front desk calls. They combine the steps: check, load, change, save.",
                        "a checked question and who is asking", "a decision, and orders to the librarian: load this, save that",
                        "The rules would be scattered over screens and addresses, and two places would soon disagree.", brain));
            }
            List<Source> librarian = files(FileLayer.REPOSITORY);
            if (!librarian.isEmpty()) {
                out.add(stage("librarian", "The librarian", db.access() == null || db.access().isBlank() ? "Data access code" : db.access(),
                        "The only one who walks into the storeroom. The brain says what it needs in simple words, and the librarian knows on which shelf it is.",
                        librarianJob(),
                        "\"find the tasks of this user\"", "a question in the database's own language (SQL), then the rows as objects",
                        "Every part of the app would write its own SQL, and one renamed column would break them all.", librarian));
            }
            List<Source> blueprint = files(FileLayer.DOMAIN);
            if (!blueprint.isEmpty()) {
                out.add(stage("blueprint", "The blueprint", java ? (has("Spring Data JPA") || has("Hibernate") ? "JPA entities (Hibernate)" : "Domain classes in Java") : "Types and models",
                        "The nouns of the project: a user, a task, an order. It says what each thing is made of and how the things belong together.",
                        java ? "An @Entity class is the twin of a table: one object is one row, one field is one column. Hibernate copies the values between the two."
                                : "Types and models describe each thing once, so the editor warns you when a field is missing or misspelled.",
                        "a row from the database", "an object the code can work with, and back again",
                        "The code would juggle loose values, and nobody could tell which ones belong together.", blueprint));
            }
            if (database) {
                List<Part> parts = new ArrayList<>(db.tables().stream()
                        .map(x -> new Part(x.name(), x.file(), x.columns().isEmpty() ? "table"
                                : x.columns().stream().limit(5).map(ProjectInsights.Column::name).collect(Collectors.joining(", "))
                                + (x.columns().size() > 5 ? " …" : ""))).toList());
                out.add(new Stage("storeroom", "The storeroom", db.engine() == null ? "Database" : db.engine(),
                        "Where everything is kept for good. Programs forget all they know when they stop; the storeroom does not. Things lie sorted in tables, like sheets with columns and rows.",
                        "The database stores rows, finds them fast with indexes, and keeps its promises with keys: a primary key names one row, a foreign key points at a row in another table and makes sure it exists.",
                        "SQL: SELECT (read), INSERT (add), UPDATE (change), DELETE (remove)", "the matching rows, or \"done\"",
                        "Everything would be gone after a restart.", parts.size(), limit(parts)));
            }
            List<Part> outside = outside();
            if (!outside.isEmpty() && (backend || !screen.isEmpty())) {
                out.add(new Stage("outside", "The outside helpers", outside.stream().map(Part::name).limit(3).collect(Collectors.joining(", ")),
                        "Work that others do better: sending an email, logging in with Google, asking an AI. The app calls them like it is called itself: over HTTP.",
                        "The server sends a request with a secret key. That key must stay on the server, because whoever has it can use the service on your bill.",
                        "a request with a secret key", "their answer, usually as JSON - or nothing, when they are down",
                        "You would have to build all of that yourself.", outside.size(), limit(outside)));
            }
            return out;
        }

        // ---- around the request -----------------------------------------------------------------------

        List<Stage> helpers() {
            List<Stage> out = new ArrayList<>();
            List<Source> power = files(FileLayer.BUILD, FileLayer.CONFIG, FileLayer.MAIN, FileLayer.SPRING_CONFIG);
            if (!power.isEmpty()) {
                out.add(stage("power", "The power switch", java ? (spring ? "Spring Boot start-up, " : "") + (has("Gradle") ? "Gradle" : "Maven") + " and configuration files" : "package.json, scripts and settings",
                        "Everything that happens before the first request: which ready-made parts are needed, which settings apply, and in which order things start.",
                        spring ? "The build file lists the libraries. main() starts Spring Boot, which reads application.yml, creates all the objects, connects to the database and opens a port."
                                : "The build file lists the libraries and the commands. Settings and secrets come from environment variables, not from the code.",
                        "the start command and the settings", "a running program that waits for requests",
                        "The program would not start, or it would start with the wrong database.", power));
            }
            List<Source> migrations = files(FileLayer.MIGRATION);
            if (!migrations.isEmpty()) {
                out.add(stage("shelves", "The shelf builder", has("Flyway") ? "Flyway migrations (SQL)" : has("Prisma") ? "Prisma schema and migrations" : "Database scripts (SQL)",
                        "Builds the shelves of the storeroom, one step at a time, and remembers which steps are done. So every computer ends up with exactly the same tables.",
                        "Each file is one change to the tables. It runs once and is never edited afterwards; a new change means a new file.",
                        "an empty or older database", "a database with the tables the code expects",
                        "The code would ask for columns that do not exist yet.", migrations));
            }
            List<Source> tests = files(FileLayer.TEST);
            if (!tests.isEmpty()) {
                out.add(stage("inspector", "The inspector", has("JUnit") ? "JUnit" + (has("Mockito") ? " and Mockito" : "") + (has("Testcontainers") ? ", Testcontainers" : "") : has("Vitest") ? "Vitest" : has("Jest") ? "Jest" : "Automated tests",
                        "Tries everything out after each change and shouts when something that used to work is broken.",
                        "A test calls the code with known input and compares the answer with the expected one.",
                        "the code", "green (fine) or red (with the place that broke)",
                        "You would find mistakes only when a user does.", tests));
            }
            List<Source> shipping = files(FileLayer.INFRA);
            if (!shipping.isEmpty()) {
                out.add(stage("delivery", "The delivery van", has("Docker") ? "Docker" + (has("GitHub Actions") ? " and GitHub Actions" : "") : has("GitHub Actions") ? "GitHub Actions" : "Deployment files",
                        "Packs the finished app and brings it to a computer on the internet, the same way every time.",
                        "A Dockerfile is the packing list: start from this system, add the app, run this command. A pipeline repeats build, test and delivery after each push.",
                        "the code", "the app running on a server",
                        "\"It works on my computer\" would stay true only there.", shipping));
            }
            return out;
        }

        // ---- it is broken, where do I look? -----------------------------------------------------------

        List<Fix> fixes(List<Stage> stages, List<Stage> helpers) {
            Set<String> have = new LinkedHashSet<>();
            stages.forEach(s -> have.add(s.id()));
            helpers.forEach(s -> have.add(s.id()));
            List<Fix> out = new ArrayList<>();
            if (have.contains("power")) {
                add(out, have, "It does not even start", "The mistake happens before the first request: a setting, a library, the database connection or a typing error.",
                        List.of("power", "shelves", "storeroom"),
                        "Read the output from the bottom up and find the last \"Caused by\" or the first \"Error\". That line names the real reason.",
                        "\"port already in use\": another copy is still running. \"connection refused\": the database is not running. \"password authentication failed\": wrong user or password in the settings.",
                        spring ? "\"required a bean of type X\": Spring could not find a class. Is it marked @Service, @Repository or @Component, and inside the main package?"
                                : "\"Cannot find module X\": run the install command (npm install) again.");
            }
            if (have.contains("screen")) {
                add(out, have, "The page is empty or a button does nothing", "The screen itself broke, or the answer from the server was not what it expected.",
                        List.of("screen", "messenger"),
                        "Press F12 in the browser. Console shows mistakes in the screen's code, with file and line.",
                        "Open Network and click again. No new line means the click never sent anything: look at the button. A red line means the server refused: look at its status number below.",
                        "\"undefined is not an object\" or \"Cannot read properties of undefined\": the code used data that has not arrived yet or is named differently.");
            }
            if (have.contains("desk")) {
                add(out, have, "Status 404: not found", "The address does not exist, or the thing with this id does not.",
                        List.of("desk", "messenger"),
                        "Compare the address in the Network tab letter by letter with the address at the front desk, including the verb.",
                        "The address is right? Then the row with this id is missing in the table.");
                add(out, have, "Status 400: bad request", "The form was filled in wrong: a field is missing, empty or has another name.",
                        List.of("forms", "desk", "messenger"),
                        "Open the request in the Network tab and compare the data that was sent with the form, field by field.",
                        "Check the types too: \"5\" in quotes is text, 5 is a number.");
            }
            if (have.contains("guard")) {
                add(out, have, "Status 401 or 403: not allowed", "401 means the guard does not know you. 403 means it knows you, but you may not do this.",
                        List.of("guard", "messenger"),
                        "401: is the token or cookie sent along, and has it expired? Log in again and compare.",
                        "403: look up the rule for this address and the role of the user.",
                        "\"blocked by CORS policy\" in the console: the server has to allow the address the page comes from.");
            }
            if (have.contains("desk") || have.contains("brain")) {
                add(out, have, "Status 500: the server broke", "Your code threw an error that nobody caught. The browser does not tell why, but the server's log does.",
                        List.of("brain", "librarian", "storeroom"),
                        "Look at the server's output, not at the browser. Find the first line of the error that names one of your own files.",
                        java ? "NullPointerException: something you used was never set. The line number tells you where; ask what could be null there."
                                : "\"x is not a function\" or \"undefined\": something you used was never set. The line number tells you where.",
                        "Paste the whole error into the box above: it finds the files of this project that are mentioned.");
            }
            if (have.contains("storeroom")) {
                add(out, have, "Data is wrong, missing or not saved", "The trip to the storeroom went differently than you think.",
                        List.of("librarian", "brain", "storeroom"),
                        "Look into the table directly. The row is wrong there? Then saving is broken. It is right there? Then loading or showing is broken.",
                        spring ? "Saved but gone again: an error later in the same @Transactional method undoes everything."
                                : "Saved but gone again: is every database call awaited?",
                        "\"column does not exist\": code and tables do not match. The database scripts have to run first.");
            }
            return out;
        }

        private static void add(List<Fix> out, Set<String> have, String symptom, String meaning, List<String> look, String... steps) {
            out.add(new Fix(symptom, meaning, look.stream().filter(have::contains).toList(), List.of(steps)));
        }

        // ---- words ------------------------------------------------------------------------------------

        String oneLine(List<Stage> stages) {
            if (stages.isEmpty()) {
                return "No parts of a running app were recognised here. Read the files in their build order instead.";
            }
            return stages.stream().map(s -> s.nickname().replaceFirst("^The ", "")).collect(Collectors.joining(" → "));
        }

        private String screenTech() {
            String base = stack == ProjectStack.NEXTJS || has("Next.js") ? "Next.js (React)" : has("React") ? "React" : has("Vue") ? "Vue"
                    : has("Angular") ? "Angular" : has("Svelte") ? "Svelte" : "HTML, CSS and JavaScript";
            return typescript && !base.startsWith("HTML") ? base + " with TypeScript" : base;
        }

        private String screenJob() {
            String ts = typescript ? " TypeScript checks the shape of the data while you type, so a misspelled field is underlined before anyone opens the page." : "";
            if (screenTech().contains("React")) {
                return "React builds the page from small functions called components. Each one says: with this data, the screen looks like this. When the data changes, React redraws only that part." + ts;
            }
            return "HTML is the structure, CSS the look, and JavaScript reacts to clicks and changes the page." + ts;
        }

        private String deskTech() {
            return spring ? "Spring MVC controllers" : stack == ProjectStack.NEXTJS ? "Next.js route handlers"
                    : has("NestJS") ? "NestJS controllers" : has("Express") ? "Express routes" : has("Fastify") ? "Fastify routes"
                    : java ? "Java request handlers" : "Request handlers";
        }

        private String deskJob() {
            if (spring) {
                return "@GetMapping(\"/tasks\") above a method means: when someone asks for /tasks, run this method. Spring turns the JSON into Java objects (Jackson), calls the method, and turns the result back into JSON.";
            }
            if (stack == ProjectStack.NEXTJS) {
                return "The folder is the address: app/api/tasks/route.ts answers /api/tasks. Functions named GET or POST handle the verbs.";
            }
            return "A route connects an address and a verb with a function: app.get('/tasks', …) runs the function whenever someone asks for /tasks.";
        }

        private String librarianJob() {
            String access = db.access() == null ? "" : db.access();
            if (access.contains("JPA")) {
                return "You only write the name of a method, like findByOwnerId. Spring Data reads the name and writes the SQL for you; Hibernate turns the rows into objects.";
            }
            if (access.contains("Prisma")) {
                return "prisma.task.findMany({ where: … }) looks like JavaScript, but Prisma turns it into SQL and returns typed objects.";
            }
            return "Functions with the queries inside. The rest of the code calls the function and never sees the SQL.";
        }

        private List<Part> outside() {
            List<Part> out = new ArrayList<>();
            ai.stream().collect(Collectors.groupingBy(AiUse::provider, java.util.LinkedHashMap::new, Collectors.toList()))
                    .forEach((provider, uses) -> out.add(new Part(provider, uses.getFirst().file(), "AI: " + uses.getFirst().how())));
            Set<String> notAHelper = Set.of("Hosting", "Database", "Container", "Local development", "CI", "CI/CD");
            services.stream().filter(s -> !notAHelper.contains(s.kind()) && out.stream().noneMatch(p -> p.name().equals(s.name())))
                    .forEach(s -> out.add(new Part(s.name(), null, s.kind())));
            return out;
        }

        // ---- building blocks --------------------------------------------------------------------------

        private boolean has(String name) {
            return tech.contains(name);
        }

        private List<Source> files(FileLayer first, FileLayer... more) {
            List<Source> out = new ArrayList<>();
            EnumSet.of(first, more).forEach(l -> out.addAll(byLayer.getOrDefault(l, List.of())));
            return out;
        }

        private String summary(String path) {
            return summaries.getOrDefault(path, "");
        }

        private Part part(String path, String about) {
            return new Part(ProjectFlows.shortName(path), path, about);
        }

        private Stage stage(String id, String nickname, String technology, String thinking, String techJob, String receives,
                            String handsOver, String without, Collection<Source> sources) {
            List<Part> parts = sources.stream().map(s -> part(s.path(), summary(s.path()))).toList();
            return new Stage(id, nickname, technology, thinking, techJob, receives, handsOver, without, sources.size(), limit(parts));
        }

        private static List<Part> limit(List<Part> parts) {
            return parts.size() > MAX_PARTS ? List.copyOf(parts.subList(0, MAX_PARTS)) : List.copyOf(parts);
        }
    }

    // ---- request names ------------------------------------------------------------------------------------

    /** What a person would call this request: "GET /api/tasks/{id}" is "Open one task". */
    static String title(String method, String path) {
        if (method.equals("ACTION")) {
            return words(path);
        }
        if (method.equals("TABLE")) {
            return "Read or change " + path + " directly";
        }
        if (method.equals("RPC")) {
            return "Run " + path + " in the database";
        }
        List<String> parts = new ArrayList<>();
        for (String p : path.split("/")) {
            if (!p.isEmpty() && !p.equals("api") && !p.matches("v\\d+")) {
                parts.add(p);
            }
        }
        boolean one = !parts.isEmpty() && isParam(parts.getLast());
        List<String> names = parts.stream().filter(p -> !isParam(p)).toList();
        if (names.isEmpty()) {
            return "Open the home page";
        }
        String last = names.getLast().toLowerCase(java.util.Locale.ROOT).replace('_', '-');
        String known = KNOWN.get(last);
        if (known != null) {
            return known;
        }
        String noun = last.replace('-', ' ');
        String single = singular(noun);
        boolean underOne = !one && parts.size() >= 2 && isParam(parts.get(parts.size() - 2)); // /tasks/{id}/complete
        String parent = names.size() > 1 ? singular(names.get(names.size() - 2).toLowerCase(java.util.Locale.ROOT).replace('-', ' ')) : null;
        boolean plural = !single.equals(noun);
        return switch (method) {
            case "GET", "ANY", "HEAD" -> one ? "Open one " + single
                    : underOne && parent != null ? "See the " + noun + " of one " + parent
                    : plural ? "See the list of " + noun : "Look up " + noun;
            case "POST" -> underOne && !plural && parent != null ? capital(noun) + " (one " + parent + ")"
                    : plural || one ? "Add a new " + single : "Send " + noun;
            case "PUT", "PATCH" -> underOne && !plural && parent != null ? "Change the " + noun + " of one " + parent : "Change " + article(single);
            case "DELETE" -> underOne && !plural && parent != null ? "Remove the " + noun + " of one " + parent : "Delete " + article(single);
            default -> method + " " + noun;
        };
    }

    private static final Map<String, String> KNOWN = Map.ofEntries(Map.entry("login", "Log in"), Map.entry("signin", "Log in"),
            Map.entry("logout", "Log out"), Map.entry("signout", "Log out"), Map.entry("register", "Create an account"),
            Map.entry("signup", "Create an account"), Map.entry("refresh", "Stay logged in"), Map.entry("me", "Look up my own account"),
            Map.entry("search", "Search"), Map.entry("upload", "Upload a file"), Map.entry("download", "Download a file"),
            Map.entry("health", "Check that the server is alive"), Map.entry("forgot-password", "Ask for a new password"),
            Map.entry("reset-password", "Set a new password"), Map.entry("checkout", "Pay for the order"));

    private static boolean isParam(String s) {
        return s.startsWith("{") || s.startsWith(":") || s.startsWith("[") || s.contains("${");
    }

    private static String singular(String noun) {
        if (noun.endsWith("ies") && noun.length() > 4) {
            return noun.substring(0, noun.length() - 3) + "y";
        }
        if (noun.matches(".*(sses|shes|ches|xes)")) {
            return noun.substring(0, noun.length() - 2);
        }
        return noun.endsWith("s") && !noun.matches(".*(ss|us|is|news|settings|progress|stats|insights)") ? noun.substring(0, noun.length() - 1) : noun;
    }

    private static String article(String noun) {
        return noun.endsWith("s") ? noun : (noun.matches("^[aeiou].*") ? "an " : "a ") + noun;
    }

    private static String capital(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    /** createTask -> "Create task" */
    private static String words(String camel) {
        return capital(camel.replaceAll("[()]", "").replaceAll("([a-z0-9])([A-Z])", "$1 $2").toLowerCase(java.util.Locale.ROOT).strip());
    }
}
