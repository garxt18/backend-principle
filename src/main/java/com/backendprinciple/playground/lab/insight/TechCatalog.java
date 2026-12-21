package com.backendprinciple.playground.lab.insight;

import com.backendprinciple.playground.lab.FileClassifier;
import com.backendprinciple.playground.lab.ProjectStack;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Source;
import com.backendprinciple.playground.lab.insight.ProjectStory.Tech;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * The technologies of a project in plain words: what each one is, which job it has, and what you would have to do
 * without it. Languages are found by their files, everything else in the build files (pom.xml, package.json, ...).
 */
final class TechCatalog {

    /** @param find searched in the build files; a rule with {@code files} looks at file names instead */
    private record Rule(String name, String category, Pattern find, Pattern files, String stage, String what, String job, String without) {
    }

    private static final List<Rule> RULES = new ArrayList<>();

    private static void lang(String name, String files, String stage, String what, String job, String without) {
        RULES.add(new Rule(name, "Language", null, Pattern.compile(files), stage, what, job, without));
    }

    private static void lib(String name, String category, String find, String stage, String what, String job, String without) {
        RULES.add(new Rule(name, category, Pattern.compile(find), null, stage, what, job, without));
    }

    private static void file(String name, String category, String files, String stage, String what, String job, String without) {
        RULES.add(new Rule(name, category, null, Pattern.compile(files), stage, what, job, without));
    }

    /** A dependency in package.json: "name": "version". */
    private static String npm(String names) {
        return "\"(?:" + names + ")\"\\s*:\\s*\"[\\^~<>=*\\dlw]";
    }

    static {
        lang("Java", ".*\\.java", "brain", "A language with strict types that runs on almost every computer.",
                "The server is written in it. The compiler checks every type before the program runs; the JVM then runs the result.",
                "You would write the server in another language, such as Kotlin, Python or TypeScript.");
        lang("Kotlin", ".*\\.kts?", "brain", "A shorter, modern relative of Java that runs on the same JVM.",
                "Code is written in it and works together with all Java libraries.", "The same code in Java, with more typing.");
        lang("TypeScript", ".*\\.tsx?", "screen", "JavaScript plus types. It is turned into plain JavaScript before it runs.",
                "You say what shape data has (a task has a title that is text), and the editor marks every place that gets it wrong.",
                "Spelling mistakes such as user.nmae would only show up when somebody opens the page.");
        lang("JavaScript", ".*\\.(jsx?|mjs|cjs)", "screen", "The language every browser understands.",
                "Reacts to clicks, loads data and changes the page. With Node.js it also runs on servers.", "Pages could only show fixed text and links.");
        lang("SQL", ".*\\.sql", "storeroom", "The language for asking a database.",
                "Creates the tables and describes which rows are wanted.", "The database could not be told what to store or find.");
        lang("CSS", ".*\\.s?css", "screen", "The language for looks: colours, spacing, layout, movement.",
                "Decides how the page looks on a phone and on a big screen.", "The page would work, but look like plain text from 1995.");

        lib("Spring Boot", "Backend", "spring-boot", "power", "A ready-made frame for Java servers.",
                "Starts a web server, reads the settings, creates your objects and connects them. You only write the parts that are special to your app.",
                "You would set up the web server, the JSON handling and every connection by hand.");
        lib("Spring Web (MVC)", "Backend", "spring-boot-starter-web(?:mvc)?\\b", "desk", "The part of Spring that answers HTTP requests.",
                "Finds the right controller method for an address and translates between JSON and Java objects.", "You would read raw text from the network and pick the method yourself.");
        lib("Spring Security", "Security", "spring-boot-starter-security|spring-security|oauth2-(?:client|resource-server)", "guard", "Login and access rules for Spring.",
                "Checks every request before your code sees it: who is it, and may they do this?", "You would have to remember the check in every single method.");
        lib("Spring Data JPA", "Database", "data-jpa", "librarian", "Writes database code from method names.",
                "findByEmail(email) is enough: Spring writes the SQL query for you.", "You would write SQL and copy every column into an object by hand.");
        lib("Hibernate", "Database", "data-jpa|hibernate-core", "blueprint", "Translates between Java objects and table rows.",
                "Loads a row as an object, notices when you change it and saves the change.", "You would write INSERT and UPDATE for every class.");
        lib("Spring Data MongoDB", "Database", "data-mongodb", "librarian", "Spring's connection to MongoDB.", "Stores and finds documents with simple method names.", "You would use the MongoDB driver directly.");
        lib("Bean Validation", "Backend", "starter-validation|hibernate-validator|jakarta\\.validation-api", "forms", "Rules for input, written as annotations.",
                "@NotBlank or @Size next to a field rejects bad input with a clear message.", "Every method would start with a row of if-checks.");
        lib("Flyway", "Database", "flyway", "shelves", "Version control for tables.",
                "Runs each SQL script once and in order, so every database looks the same.", "Everybody would change the tables by hand and forget one.");
        lib("Liquibase", "Database", "liquibase", "shelves", "Version control for tables.", "Applies each change to the database once and in order.", "Everybody would change the tables by hand and forget one.");
        lib("Lombok", "Tools", "lombok", null, "Writes boring Java code while compiling.", "@Getter or @Builder adds the methods you do not see in the file.", "The classes would be longer, but would work the same.");
        lib("MapStruct", "Tools", "mapstruct", "forms", "Writes the copying between similar objects.", "Turns entities into DTOs and back.", "You would copy field by field.");
        lib("JSON Web Tokens", "Security", "jjwt|java-jwt|nimbus-jose|oauth2-resource-server|" + npm("jsonwebtoken|jose"), "guard", "A signed pass that says who you are.",
                "After login the browser gets the pass and shows it with every request. The server only checks the signature.", "The server would have to remember every logged-in person.");
        lib("springdoc / OpenAPI", "Tools", "springdoc|springfox", "desk", "A manual of the API that writes itself.", "Shows every address on a page where you can try it out.", "You would write the manual by hand, and it would soon be wrong.");
        lib("Spring Boot Actuator", "Tools", "actuator", "power", "Health checks and measurements.", "Tells the hosting whether the app is alive and how busy it is.", "You would notice problems only when users complain.");
        lib("Spring AI", "AI", "spring-ai", "outside", "Connects Spring apps with AI models.", "Sends questions to a model and turns the answer into Java objects.", "You would write the HTTP calls to each AI provider yourself.");
        lib("Apache Kafka", "Backend", "kafka", "outside", "A post office for events between programs.", "One part writes \"order created\"; others read it when they have time.", "Every part would call the others directly and wait for them.");
        lib("RabbitMQ", "Backend", "amqp|rabbitmq", "outside", "A queue for work that can wait.", "Keeps jobs safe until a worker takes them.", "Slow work would block the user's request.");
        lib("Redis", "Database", "data-redis|jedis|lettuce|" + npm("redis|ioredis|@upstash/redis"), "storeroom", "A very fast store in memory.", "Keeps answers that are needed often, so the database is asked less.", "The database would answer the same question again and again.");
        lib("Caffeine", "Tools", "caffeine", "brain", "A small, fast memory inside the app.", "Remembers results for a while instead of computing them again.", "The same work would be done for every request.");
        lib("Resilience4j", "Backend", "resilience4j", "outside", "Protection against broken neighbours.", "Stops calling a service that keeps failing, and tries again later.", "One slow service could freeze your whole app.");
        lib("JUnit", "Testing", "junit|spring-boot-starter-[\\w-]*test", "inspector", "Runs Java tests.", "Calls your code with known input and checks the answer.", "You would click through the app after every change.");
        lib("Mockito", "Testing", "mockito|spring-boot-starter-test", "inspector", "Stand-ins for tests.", "Replaces the database or another class with an actor that says what you tell it.", "Every test would need the real thing.");
        lib("Testcontainers", "Testing", "testcontainers", "inspector", "Real databases for tests, thrown away afterwards.", "Starts a fresh PostgreSQL in Docker, runs the tests, deletes it.", "Tests would run on a fake database that behaves differently.");
        file("Maven", "Tools", "(.*/)?pom\\.xml", "power", "Fetches libraries and builds Java projects.", "pom.xml lists what is needed; one command downloads, compiles, tests and packs.", "You would download dozens of library files by hand.");
        file("Gradle", "Tools", "(.*/)?build\\.gradle(\\.kts)?", "power", "Fetches libraries and builds projects.", "The build file lists what is needed; one command does the rest.", "You would download dozens of library files by hand.");

        lib("React", "Frontend", npm("react"), "screen", "A library for building screens from small pieces.",
                "Each component is a function: data in, picture out. When the data changes, React updates the page.", "You would find and change every bit of the page by hand.");
        lib("Next.js", "Frontend", npm("next"), "screen", "React plus a server.", "Folders become addresses, and pages can be prepared on the server before they are sent.", "You would need a separate server and set up the addresses yourself.");
        lib("Vue", "Frontend", npm("vue|nuxt"), "screen", "A library for building screens from small pieces.", "Connects data and page, so the page follows the data.", "You would change the page by hand.");
        lib("Angular", "Frontend", npm("@angular/core"), "screen", "A complete frame for large web apps.", "Brings components, addresses and forms in one package.", "You would choose and connect these parts yourself.");
        lib("Svelte", "Frontend", npm("svelte|@sveltejs/kit"), "screen", "Builds screens and leaves almost no library behind.", "Turns components into small, direct JavaScript.", "You would change the page by hand.");
        lib("Vite", "Tools", npm("vite"), "power", "Starts and builds the frontend quickly.", "While you work it shows every change at once; at the end it packs small files for the browser.", "You would reload by hand and send hundreds of files.");
        lib("Tailwind CSS", "Frontend", npm("tailwindcss|@tailwindcss/[\\w-]+"), "screen", "Ready-made style words.", "class=\"p-4 rounded\" gives space and round corners without a CSS file.", "You would write the CSS yourself.");
        lib("TanStack Query", "Frontend", npm("@tanstack/react-query|react-query"), "messenger", "Looks after data that comes from the server.", "Loads it, remembers it, and loads it again when it is old.", "Every page would handle loading, errors and repeats on its own.");
        lib("Axios", "Frontend", npm("axios"), "messenger", "Sends HTTP requests.", "A shorter way to talk to the server.", "You would use the browser's own fetch, which also works.");
        lib("React Router", "Frontend", npm("react-router|react-router-dom"), "screen", "Addresses inside a React app.", "Shows another page for another address without reloading.", "The app would have only one address, and the back button would leave it.");
        lib("Redux", "Frontend", npm("redux|@reduxjs/toolkit"), "screen", "One shared memory for the whole screen.", "Parts that are far apart can read and change the same data.", "Data would be handed down from part to part.");
        lib("Zustand", "Frontend", npm("zustand"), "screen", "A small shared memory for the screen.", "Parts that are far apart can use the same data.", "Data would be handed down from part to part.");
        lib("Three.js", "Frontend", npm("three|@react-three/fiber"), "screen", "3D pictures in the browser.", "Draws 3D scenes with the graphics card.", "You would write the maths for the graphics card yourself.");
        lib("Framer Motion", "Frontend", npm("framer-motion|motion"), "screen", "Smooth movement for React.", "Animates parts when they appear, move or leave.", "You would write each animation in CSS.");
        lib("Express", "Backend", npm("express"), "desk", "A small web server for Node.js.", "Connects an address with a function.", "You would use the bare HTTP module of Node.js.");
        lib("NestJS", "Backend", npm("@nestjs/core"), "desk", "A structured frame for Node.js servers, similar to Spring.", "Controllers, services and modules are connected for you.", "You would invent your own structure.");
        lib("Fastify", "Backend", npm("fastify"), "desk", "A fast web server for Node.js.", "Connects an address with a function.", "You would use the bare HTTP module of Node.js.");
        lib("Prisma", "Database", npm("prisma|@prisma/client"), "librarian", "Database access with types.", "One schema file describes the tables; the queries look like normal code.", "You would write SQL by hand and guess the types.");
        lib("Drizzle", "Database", npm("drizzle-orm"), "librarian", "SQL written as TypeScript.", "Tables and queries are checked while you type.", "You would write SQL as plain text.");
        lib("Mongoose", "Database", npm("mongoose"), "librarian", "Gives MongoDB documents a fixed shape.", "Checks and stores objects.", "Every document could look different.");
        lib("Supabase", "Database", npm("@supabase/[\\w-]+"), "storeroom", "PostgreSQL with login and files, ready to use.", "The screen can talk to the database directly; rules in the database decide who may see what.", "You would build a server, a login and a file store.");
        lib("Firebase", "Database", npm("firebase|firebase-admin"), "storeroom", "Google's ready-made database and login.", "Stores data and tells every screen when it changes.", "You would build a server for that.");
        lib("NextAuth / Auth.js", "Security", npm("next-auth|@auth/core"), "guard", "Login for Next.js.", "Handles Google login, sessions and cookies.", "You would build the login yourself, which is easy to get wrong.");
        lib("Zod", "Backend", npm("zod"), "forms", "Checks data while the program runs.", "You describe the shape once; anything else is rejected.", "You would trust that the data is right.");
        lib("Stripe", "Backend", npm("stripe|@stripe/[\\w-]+") + "|stripe-java", "outside", "Takes payments.", "Card details go to Stripe and never touch your server.", "You would need permission to handle card numbers.");
        lib("OpenAI", "AI", npm("openai|@ai-sdk/openai") + "|openai-java", "outside", "AI models over the internet.", "The server sends a text and gets a text back.", "The AI feature would not work.");
        lib("Claude (Anthropic)", "AI", npm("@anthropic-ai/sdk|@ai-sdk/anthropic") + "|anthropic-java", "outside", "AI models over the internet.", "The server sends a text and gets a text back.", "The AI feature would not work.");
        lib("Vitest", "Testing", npm("vitest"), "inspector", "Runs tests for Vite projects.", "Calls your code with known input and checks the answer.", "You would click through the app after every change.");
        lib("Jest", "Testing", npm("jest"), "inspector", "Runs JavaScript tests.", "Calls your code with known input and checks the answer.", "You would click through the app after every change.");
        lib("Playwright", "Testing", npm("@playwright/test|playwright"), "inspector", "A robot that uses a real browser.", "Clicks through the app like a person and checks what appears.", "Nobody would notice a broken button until a user does.");
        lib("ESLint", "Tools", npm("eslint"), "inspector", "A spelling checker for code.", "Points out typical mistakes while you type.", "You would find them later, one by one.");
        file("Docker", "Hosting", "(.*/)?(Dockerfile[^/]*|(docker-)?compose[^/]*\\.ya?ml)", "delivery", "Packs an app with everything it needs.", "The same package runs on your computer and on the server.", "You would install the right versions on every computer.");
        file("GitHub Actions", "Hosting", "(.*/)?\\.github/workflows/.*", "delivery", "A robot that works after every push.", "Builds and tests the code, and can publish it.", "You would do these steps by hand and sometimes forget one.");
        file("Kubernetes", "Hosting", "(.*/)?(k8s|kubernetes|helm)/.*\\.ya?ml", "delivery", "Runs many packages on many servers.", "Restarts what crashes and starts more copies when it gets busy.", "You would watch the servers yourself.");
    }

    private TechCatalog() {
    }

    static List<Tech> detect(List<Source> sources, ProjectStack stack) {
        StringBuilder build = new StringBuilder();
        for (Source s : sources) {
            String name = FileClassifier.fileName(s.path());
            if (name.equals("package.json") || name.equals("pom.xml") || name.startsWith("build.gradle") || name.equals("libs.versions.toml")) {
                build.append(s.content()).append('\n');
            }
        }
        List<Tech> out = new ArrayList<>();
        for (Rule r : RULES) {
            String evidence;
            if (r.files() != null) {
                long count = sources.stream().filter(s -> r.files().matcher(s.path()).matches()).count();
                if (count == 0) {
                    continue;
                }
                evidence = count == 1 ? "1 file" : count + " files";
            } else if (r.find().matcher(build).find()) {
                evidence = "listed in the build file";
            } else {
                continue;
            }
            out.add(new Tech(r.name(), r.category(), r.what(), r.job(), r.without(), evidence, r.stage()));
        }
        if (stack.javascript() || out.stream().noneMatch(t -> t.name().equals("Java"))) {
            return out;
        }
        // A Java project: its frontend language and tools come after the backend ones.
        List<Tech> sorted = new ArrayList<>(out);
        sorted.sort(java.util.Comparator.comparingInt(t -> t.category().equals("Frontend") || t.name().equals("CSS") ? 1 : 0));
        return sorted;
    }
}
