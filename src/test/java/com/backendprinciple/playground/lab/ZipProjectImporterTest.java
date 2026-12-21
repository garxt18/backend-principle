package com.backendprinciple.playground.lab;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.backendprinciple.playground.common.error.ApiException;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;

class ZipProjectImporterTest {

    private final ZipProjectImporter importer = new ZipProjectImporter(new LabProperties(15, 400, 1000, 5000));

    @Test
    void importsSourceFilesStripsCommonRootAndIgnoresBuildOutput() throws IOException {
        var result = importer.read(zip(Map.of(
                "shop-main/pom.xml", "<project/>",
                "shop-main/src/main/java/App.java", "class App {}\r\n",
                "shop-main/target/classes/App.class", "binary",
                "shop-main/node_modules/x/index.js", "x",
                "shop-main/.git/config", "[core]",
                "shop-main/logo.png", "png")));

        assertThat(result.files()).extracting(ZipProjectImporter.ImportedFile::path)
                .containsExactlyInAnyOrder("pom.xml", "src/main/java/App.java");
        assertThat(result.files()).filteredOn(f -> f.path().endsWith(".java"))
                .first().extracting(ZipProjectImporter.ImportedFile::content).isEqualTo("class App {}\n");
    }

    @Test
    void rejectsZipSlipPaths() throws IOException {
        var result = importer.read(zip(Map.of("../../etc/passwd.txt", "root", "ok/App.java", "class A {}")));
        assertThat(result.files()).extracting(ZipProjectImporter.ImportedFile::path).containsExactly("App.java");
        assertThat(result.skipped()).anyMatch(s -> s.contains("unsafe path"));
    }

    @Test
    void skipsOversizedFilesAndStopsZipBombs() throws IOException {
        var big = importer.read(zip(Map.of("Big.java", "x".repeat(1500), "Small.java", "class S {}")));
        assertThat(big.files()).extracting(ZipProjectImporter.ImportedFile::path).containsExactly("Small.java");
        assertThat(big.skipped()).anyMatch(s -> s.startsWith("Big.java"));

        var entries = new java.util.HashMap<String, String>();
        for (int i = 0; i < 8; i++) {
            entries.put("F" + i + ".java", "y".repeat(900));
        }
        // 8 x 900 bytes > the 5000-byte project cap: the first files are kept, the rest reported, no failure.
        var capped = importer.read(zip(entries));
        assertThat(capped.files()).hasSize(5);
        assertThat(capped.skipped()).anyMatch(s -> s.startsWith("3 more source files"));
    }

    @Test
    void neverUnpacksIgnoredFolders() throws IOException {
        // 50 MB of zeros compresses to ~50 KB; inside node_modules/ it must not even be decompressed.
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(out)) {
            zos.putNextEntry(new ZipEntry("app/node_modules/huge/index.js"));
            byte[] zeros = new byte[1 << 20];
            for (int i = 0; i < 50; i++) {
                zos.write(zeros);
            }
            zos.closeEntry();
            zos.putNextEntry(new ZipEntry("app/src/App.java"));
            zos.write("class App {}".getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }
        long start = System.nanoTime();
        var result = importer.read(new ByteArrayInputStream(out.toByteArray()));
        assertThat(result.files()).extracting(ZipProjectImporter.ImportedFile::path).containsExactly("App.java");
        assertThat(java.time.Duration.ofNanos(System.nanoTime() - start)).isLessThan(java.time.Duration.ofSeconds(2));
    }

    /** A real .env must never reach the database: only the variable names are useful for understanding a project. */
    @Test
    void valuesInRealEnvFilesAreNotStored() throws IOException {
        var result = importer.read(zip(Map.of(
                "shop/.env", "# keys\nexport STRIPE_KEY=sk_live_abc\nDB_PASSWORD = \"hunter2 x\"\nEMPTY=\nPEM=\"-----BEGIN\nMIIsecret\n-----END\"\n",
                "shop/prod.env", "TOKEN=t0ps3cret",
                "shop/.env.example", "STRIPE_KEY=your-key-here",
                "shop/App.java", "class App {}")));
        Map<String, String> byPath = result.files().stream()
                .collect(java.util.stream.Collectors.toMap(ZipProjectImporter.ImportedFile::path, ZipProjectImporter.ImportedFile::content));

        assertThat(byPath.get(".env")).contains("STRIPE_KEY=", "DB_PASSWORD", "# keys")
                .doesNotContain("sk_live_abc").doesNotContain("hunter2").doesNotContain("MIIsecret");
        assertThat(byPath.get("prod.env")).contains("TOKEN=").doesNotContain("t0ps3cret");
        assertThat(byPath.get(".env.example")).isEqualTo("STRIPE_KEY=your-key-here");
        assertThat(result.skipped()).anyMatch(s -> s.startsWith(".env") || s.startsWith("shop/.env"));
    }

    /** "build", "logs" or "bin" is output at the project root, but an ordinary package name inside src/. */
    @Test
    void sourcePackagesNamedLikeBuildFoldersAreKept() throws IOException {
        var result = importer.read(zip(Map.of(
                "pom.xml", "<project/>",
                "build/Generated.java", "class Generated {}",
                "src/main/java/shop/logs/AuditLog.java", "class AuditLog {}",
                "src/app/coverage/page.tsx", "export default function P() {}",
                "src/node_modules/x/index.js", "x")));
        assertThat(result.files()).extracting(ZipProjectImporter.ImportedFile::path)
                .containsExactlyInAnyOrder("pom.xml", "src/main/java/shop/logs/AuditLog.java", "src/app/coverage/page.tsx");
    }

    /** Zips from older tools store file names in the computer's own encoding instead of UTF-8. */
    @Test
    void oneOddFileNameDoesNotRejectTheWholeZip() throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(out, StandardCharsets.ISO_8859_1)) {
            for (String name : new String[] {"docs/r\u00e9sum\u00e9.pdf", "src/App.java", "pom.xml"}) {
                zos.putNextEntry(new ZipEntry(name));
                zos.write("class App {}".getBytes(StandardCharsets.UTF_8));
                zos.closeEntry();
            }
        }
        var result = importer.read(new ByteArrayInputStream(out.toByteArray()));
        assertThat(result.files()).extracting(ZipProjectImporter.ImportedFile::path).containsExactlyInAnyOrder("src/App.java", "pom.xml");
    }

    @Test
    void rejectsGarbage() {
        assertThatThrownBy(() -> importer.read(new ByteArrayInputStream("definitely not a zip".getBytes(StandardCharsets.UTF_8))))
                .isInstanceOf(ApiException.class).hasMessageContaining("not a valid .zip");
    }

    @Test
    void sanitizeBlocksTraversalAndAbsolutePaths() {
        assertThat(ZipProjectImporter.sanitize("a/../b")).isNull();
        assertThat(ZipProjectImporter.sanitize("/etc/x")).isNull();
        assertThat(ZipProjectImporter.sanitize("a\\..\\b")).isNull();
        assertThat(ZipProjectImporter.sanitize("C:\\Windows\\x")).isNull();
        // Zips made by older Windows tools separate folders with "\"; they are the same project.
        assertThat(ZipProjectImporter.sanitize("src\\Main.java")).isEqualTo("src/Main.java");
        assertThat(ZipProjectImporter.sanitize("src/Main.java")).isEqualTo("src/Main.java");
    }

    private static ByteArrayInputStream zip(Map<String, String> files) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(out)) {
            for (var e : files.entrySet()) {
                zos.putNextEntry(new ZipEntry(e.getKey()));
                zos.write(e.getValue().getBytes(StandardCharsets.UTF_8));
                zos.closeEntry();
            }
        }
        return new ByteArrayInputStream(out.toByteArray());
    }
}
