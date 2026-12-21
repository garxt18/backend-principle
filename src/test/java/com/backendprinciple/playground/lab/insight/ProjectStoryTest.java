package com.backendprinciple.playground.lab.insight;

import static org.assertj.core.api.Assertions.assertThat;

import com.backendprinciple.playground.lab.FileLayer;
import com.backendprinciple.playground.lab.ProjectStack;
import com.backendprinciple.playground.lab.insight.ProjectInsights.Source;
import com.backendprinciple.playground.lab.insight.ProjectStory.Stage;
import com.backendprinciple.playground.lab.insight.ProjectStory.Story;
import com.backendprinciple.playground.lab.insight.ProjectStory.Tech;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class ProjectStoryTest {

    private static Story story(ProjectStack stack, List<Source> sources) {
        return ProjectInsights.analyze(sources, stack).story();
    }

    private static Source file(String path, FileLayer layer, String content) {
        return new Source(path, path, content, layer);
    }

    private static final List<Source> SPRING = List.of(
            file("pom.xml", FileLayer.BUILD, """
                    <project><parent><artifactId>spring-boot-starter-parent</artifactId></parent>
                    <artifactId>spring-boot-starter-web</artifactId><artifactId>spring-boot-starter-data-jpa</artifactId>
                    <artifactId>spring-boot-starter-security</artifactId><artifactId>postgresql</artifactId></project>"""),
            file("src/main/resources/application.yml", FileLayer.CONFIG, "spring:\n  datasource:\n    url: jdbc:postgresql://localhost/tasks\n"),
            file("src/main/java/a/Task.java", FileLayer.DOMAIN, "@Entity\n@Table(name = \"tasks\")\npublic class Task {\n  @Id\n  private Long id;\n  private String title;\n}"),
            file("src/main/java/a/TaskRepository.java", FileLayer.REPOSITORY, "public interface TaskRepository extends JpaRepository<Task, Long> {}"),
            file("src/main/java/a/TaskService.java", FileLayer.SERVICE, "@Service\npublic class TaskService {\n  private final TaskRepository repo;\n  public Task add(Task t) { return repo.save(t); }\n}"),
            file("src/main/java/a/SecurityConfig.java", FileLayer.SECURITY, "@Configuration\npublic class SecurityConfig {}"),
            file("src/main/java/a/TaskController.java", FileLayer.CONTROLLER, """
                    @RestController
                    @RequestMapping("/api/tasks")
                    public class TaskController {
                      private final TaskService service;
                      @PostMapping
                      public Task add(@RequestBody Task t) { return service.add(t); }
                    }"""));

    @Test
    void aSpringProjectIsToldInTheOrderARequestTravels() {
        Story story = story(ProjectStack.SPRING, SPRING);
        assertThat(story.stages()).extracting(Stage::id).containsExactly("guard", "desk", "brain", "librarian", "blueprint", "storeroom");
        assertThat(story.helpers()).extracting(Stage::id).containsExactly("power");
        assertThat(story.oneLine()).startsWith("guard → front desk → brain");
        assertThat(story.stages()).allSatisfy(s -> {
            assertThat(s.thinking()).isNotBlank();
            assertThat(s.technology()).isNotBlank();
            assertThat(s.without()).isNotBlank();
            assertThat(s.parts()).isNotEmpty();
        });
        assertThat(story.technologies()).extracting(Tech::name)
                .contains("Java", "Spring Boot", "Spring Web (MVC)", "Spring Security", "Spring Data JPA", "Hibernate", "Maven")
                .doesNotContain("React", "JSON Web Tokens", "TypeScript");
    }

    @Test
    void everyFixPointsOnlyAtLayersTheProjectHas() {
        Story story = story(ProjectStack.SPRING, SPRING);
        List<String> ids = new ArrayList<>(story.stages().stream().map(Stage::id).toList());
        ids.addAll(story.helpers().stream().map(Stage::id).toList());
        assertThat(story.fixes()).isNotEmpty().allSatisfy(f -> {
            assertThat(f.look()).isNotEmpty();
            assertThat(ids).containsAll(f.look());
            assertThat(f.steps()).isNotEmpty();
        });
        assertThat(story.fixes()).noneMatch(f -> f.symptom().contains("page is empty")); // there is no screen here
    }

    @Test
    void aFrontendIsNotTalkedAboutAsIfItHadAServer() {
        Story story = story(ProjectStack.REACT, List.of(
                file("package.json", FileLayer.BUILD, "{\"dependencies\":{\"react\":\"^19.0.0\",\"zod\":\"^4\"},\"devDependencies\":{\"vite\":\"^8\",\"typescript\":\"~5.9\"}}"),
                file("src/App.tsx", FileLayer.UI_COMPONENT, "export default function App() {\n  fetch('/api/tasks')\n  return <p>Hi</p>\n}")));
        assertThat(story.stages()).extracting(Stage::id).contains("screen", "messenger").doesNotContain("desk", "storeroom", "guard");
        assertThat(story.stages().getFirst().technology()).isEqualTo("React with TypeScript");
        assertThat(story.technologies()).extracting(Tech::name).contains("React", "TypeScript", "Vite", "Zod").doesNotContain("Java", "Next.js");
    }

    @Test
    void anEmptyProjectStillGetsAnAnswer() {
        assertThat(story(ProjectStack.OTHER, List.of(file("README.md", FileLayer.OTHER, "# Hello"))).oneLine()).contains("No parts");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            GET    | /api/tasks                 | See the list of tasks
            GET    | /api/tasks/{id}            | Open one task
            POST   | /api/v1/categories         | Add a new category
            PUT    | /api/orders/{id}           | Change an order
            DELETE | /api/tasks/{id}            | Delete a task
            GET    | /api/users/{id}/orders     | See the orders of one user
            POST   | /api/auth/login            | Log in
            POST   | /api/tasks/{id}/complete   | Complete (one task)
            GET    | /                          | Open the home page
            GET    | /api/progress              | Look up progress
            POST   | /api/addresses             | Add a new address
            ACTION | createTask                 | Create task
            TABLE  | tasks                      | Read or change tasks directly""")
    void requestsGetNamesAPersonWouldUse(String method, String path, String title) {
        assertThat(ProjectStory.title(method, path)).isEqualTo(title);
    }
}
