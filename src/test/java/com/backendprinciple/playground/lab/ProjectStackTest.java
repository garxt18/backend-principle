package com.backendprinciple.playground.lab;

import static org.assertj.core.api.Assertions.assertThat;

import com.backendprinciple.playground.lab.ZipProjectImporter.ImportedFile;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class ProjectStackTest {

    private static String labelOf(String... pathsAndContents) {
        List<ImportedFile> files = new ArrayList<>();
        for (int i = 0; i < pathsAndContents.length; i += 2) {
            files.add(new ImportedFile(pathsAndContents[i], pathsAndContents[i + 1]));
        }
        return ProjectStack.detect(files).label();
    }

    @Test
    void springIsOnlyClaimedWhenTheProjectUsesSpring() {
        assertThat(labelOf("pom.xml", "<parent>org.springframework.boot</parent>", "App.java", "class App {}")).isEqualTo("Spring Boot");
        assertThat(labelOf("pom.xml", "<project/>", "App.java", "import org.springframework.boot.SpringApplication;")).isEqualTo("Spring Boot");
        assertThat(labelOf("pom.xml", "<project/>", "App.java", "class App {}")).isEqualTo("Java");
        assertThat(labelOf("Main.java", "class Main {}")).isEqualTo("Java");
        assertThat(labelOf("README.md", "# notes", "schema.sql", "create table a (id int);")).isEqualTo("Other");
    }
}
