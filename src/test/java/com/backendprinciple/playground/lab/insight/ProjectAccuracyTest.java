package com.backendprinciple.playground.lab.insight;

import static org.assertj.core.api.Assertions.assertThat;

import com.backendprinciple.playground.lab.BuildOrderPlanner;
import com.backendprinciple.playground.lab.FileClassifier;
import com.backendprinciple.playground.lab.FileLayer;
import com.backendprinciple.playground.lab.ProjectStack;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Endpoint;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Source;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Layouts and code styles real projects use that a simple text search easily gets wrong. */
class ProjectAccuracyTest {

    private static List<String> endpointsOf(String controller) {
        return ProjectInsights.endpoints(List.of(new Source("1", "src/main/java/a/TaskController.java", controller, FileLayer.CONTROLLER)))
                .stream().map((Endpoint e) -> e.method() + " " + e.path()).toList();
    }

    @Test
    void aCommentAboutTheClassDoesNotHideItsBasePath() {
        assertThat(endpointsOf("""
                /** This class is the entry point; every class Foo below it is internal. */
                // class TaskController handles tasks
                @RestController
                @RequestMapping("/api/tasks")
                public class TaskController {
                    // @GetMapping("/old") public String old() { return ""; }
                    @GetMapping("/{id}")
                    public Task one(@PathVariable long id) { return null; }
                }
                """)).containsExactly("GET /api/tasks/{id}");
    }

    @Test
    void onlyThePathOfAMappingIsReadAsThePath() {
        assertThat(endpointsOf("""
                @RestController
                @RequestMapping(produces = "application/json", path = "/api/tasks")
                public class TaskController {
                    @GetMapping(produces = "text/csv")
                    public String csv() { return ""; }
                    @PostMapping(consumes = "text/plain", value = "/import")
                    public String load() { return "http://example.com"; }
                    @DeleteMapping({"/{id}", "/old/{id}"})
                    public void remove() { }
                }
                """)).containsExactlyInAnyOrder("GET /api/tasks", "POST /api/tasks/import", "DELETE /api/tasks/{id}");
    }

    @Test
    void nextJsAppsInsideAMonorepoAreRecognised() {
        assertThat(FileClassifier.layer("web/app/page.tsx", "", ProjectStack.NEXTJS)).isEqualTo(FileLayer.UI_PAGE);
        assertThat(FileClassifier.layer("apps/web/src/app/api/tasks/route.ts", "", ProjectStack.NEXTJS)).isEqualTo(FileLayer.CONTROLLER);
        assertThat(FileClassifier.layer("apps/web/middleware.ts", "", ProjectStack.NEXTJS)).isEqualTo(FileLayer.SECURITY);
        assertThat(FileClassifier.layer("app/web/page.tsx", "", ProjectStack.NEXTJS)).isEqualTo(FileLayer.UI_PAGE);
    }

    @Test
    void aStartClassInKotlinAndARecordAreNotServices() {
        assertThat(FileClassifier.layer("src/main/kotlin/a/TaskRepository.kt", "interface TaskRepository : CrudRepository<Task, Long>", ProjectStack.SPRING)).isEqualTo(FileLayer.REPOSITORY);
        assertThat(FileClassifier.layer("src/main/kotlin/a/App.kt", """
                import org.springframework.boot.autoconfigure.SpringBootApplication
                import org.springframework.boot.runApplication
                @SpringBootApplication
                class App
                fun main(args: Array<String>) { runApplication<App>(*args) }""", ProjectStack.SPRING)).isEqualTo(FileLayer.MAIN);
        assertThat(FileClassifier.layer("src/main/java/a/Greeting.java", "package a;\n\npublic record Greeting(long id, String content) { }\n", ProjectStack.SPRING)).isEqualTo(FileLayer.DTO);
        assertThat(FileClassifier.layer("src/main/kotlin/a/Greeting.kt", "package a\n\ndata class Greeting(val id: Long)\n", ProjectStack.SPRING)).isEqualTo(FileLayer.DTO);
        assertThat(FileClassifier.layer("src/main/java/a/PriceHelper.java", "public class PriceHelper {\n    record Pair(int a, int b) { }\n}", ProjectStack.SPRING)).isEqualTo(FileLayer.SERVICE);
    }

    private static List<String> tablesOf(Source... files) {
        return ProjectInsights.database(List.of(files), ProjectStack.SPRING).tables().stream().map(ProjectInsights.Table::name).toList();
    }

    private static Source sql(String name, String content) {
        return new Source(name, "src/main/resources/db/migration/" + name, content, FileLayer.MIGRATION);
    }

    @Test
    void aTableThatALaterMigrationDeletedIsNotListed() {
        // In a file listing V10 comes before V2, but it runs after it.
        assertThat(tablesOf(
                sql("V1__init.sql", "CREATE TABLE users (id BIGINT PRIMARY KEY);\nCREATE TABLE old_a (id BIGINT);\nCREATE TABLE old_b (id BIGINT);"),
                sql("V10__clean.sql", "DROP TABLE IF EXISTS old_a, public.old_b CASCADE;\nDROP TABLE tags;\nCREATE TABLE tags (name TEXT);"),
                sql("V2__tags.sql", "CREATE TABLE tags (id BIGINT);"))).containsExactlyInAnyOrder("users", "tags");
    }

    @Test
    void undoScriptsDoNotRemoveTables() {
        assertThat(tablesOf(
                sql("001_users.up.sql", "CREATE TABLE users (id BIGINT);"),
                sql("001_users.down.sql", "DROP TABLE users;"),
                sql("002_tasks.sql", "-- +goose Up\nCREATE TABLE tasks (id BIGINT);\n-- +goose Down\nDROP TABLE tasks;"))).containsExactlyInAnyOrder("users", "tasks");
    }

    @Test
    void aClassThatOnlyTalksAboutEntitiesIsNotATable() {
        assertThat(tablesOf(
                new Source("1", "src/main/java/a/Explainer.java", "/** Reads @Entity classes. */\npublic class Explainer {\n    String s = \"@Entity\";\n}", FileLayer.SERVICE),
                new Source("2", "src/main/java/a/Task.java", "@Entity\npublic class Task {\n    @Id private Long id;\n}", FileLayer.DOMAIN))).containsExactly("task");
    }

    @Test
    void anAnnotationThatIsOnlyMentionedDoesNotDecideTheLayer() {
        assertThat(FileClassifier.layer("src/main/java/a/Explainer.java", "/** Explains @RestController. */\npublic class Explainer {\n    String text = \"@Entity maps a table\";\n}", ProjectStack.SPRING)).isEqualTo(FileLayer.SERVICE);
        assertThat(FileClassifier.layer("src/main/java/a/Api.java", "@Slf4j @RestController\npublic class Api { }", ProjectStack.SPRING)).isEqualTo(FileLayer.CONTROLLER);
        assertThat(FileClassifier.layer("src/main/java/a/Api.java", "@RequestMapping(\"/a\")\n  @RestController\npublic class Api { }", ProjectStack.SPRING)).isEqualTo(FileLayer.CONTROLLER);
    }

    /** 1000 files is the upload limit. Measures ordering plus the full analysis. */
    @Test
    void aProjectAtTheUploadLimitIsAnalysedInSeconds() {
        List<BuildOrderPlanner.Candidate> files = new ArrayList<>();
        for (int i = 0; i < 1000; i++) {
            StringBuilder body = new StringBuilder("package a;\n@Service\npublic class Order" + i + "Service {\n");
            for (int j = 1; j <= 5; j++) {
                body.append("    private final Order").append((i + j * 7) % 1000).append("Service dep").append(j).append(";\n");
            }
            for (int j = 0; j < 40; j++) {
                body.append("    public String handleRequest").append(j).append("(String input) {\n        return dep1.handleRequest")
                        .append(j).append("(input) + \"value number ").append(j).append("\";\n    }\n\n");
            }
            files.add(new BuildOrderPlanner.Candidate("src/main/java/a/Order" + i + "Service.java", FileLayer.SERVICE, body.append("}\n").toString()));
        }
        long start = System.nanoTime();
        List<BuildOrderPlanner.Candidate> ordered = BuildOrderPlanner.order(files);
        long planned = System.nanoTime();
        List<Source> sources = ordered.stream().map(c -> new Source(c.path(), c.path(), c.content(), c.layer())).toList();
        ProjectInsights.analyze(sources, ProjectStack.SPRING);
        long analysed = System.nanoTime();
        System.out.printf("MEASURE order=%d ms analyse=%d ms%n", (planned - start) / 1_000_000, (analysed - planned) / 1_000_000);
        assertThat(ordered).hasSize(1000);
        assertThat(Duration.ofNanos(analysed - start)).isLessThan(Duration.ofSeconds(15));
    }

    @Test
    void javaReferencesIgnoreCommentsAndStrings() {
        List<Source> sources = List.of(
                new Source("1", "a/Order.java", "class Order {}", FileLayer.DOMAIN),
                new Source("2", "a/Cart.java", "class Cart { Order order; }", FileLayer.DOMAIN),
                new Source("3", "a/Mail.java", "/* not an Order */ class Mail { String s = \"Order shipped\"; // Order\n }", FileLayer.DOMAIN));
        Map<String, Source> byPath = new java.util.LinkedHashMap<>();
        sources.forEach(s -> byPath.put(s.path(), s));
        Map<String, Set<String>> uses = ProjectInsights.dependencies(sources, byPath);
        assertThat(uses.get("a/Cart.java")).containsExactly("a/Order.java");
        assertThat(uses.get("a/Mail.java")).isEmpty();
    }
}
