package com.backendprinciple.playground.lab;

import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.common.security.AuthUser;
import com.backendprinciple.playground.common.security.CurrentUser;
import com.backendprinciple.playground.lab.insight.ProjectInsights;
import com.backendprinciple.playground.lab.insight.ProjectSymbols;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.unit.DataSize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/lab")
public class LabController {

    private final LabService lab;
    private final LabSyncService sync;
    private final ZipProjectImporter importer;
    private final LabAiService ai;
    private final GitHubDownloader github;
    private final LabShareService shares;
    private final LabExploreService explore;
    private final DataSize maxUpload;

    public LabController(LabService lab, LabSyncService sync, ZipProjectImporter importer, LabAiService ai,
                         GitHubDownloader github, LabShareService shares, LabExploreService explore,
                         @Value("${spring.servlet.multipart.max-file-size}") DataSize maxUpload) {
        this.maxUpload = maxUpload;
        this.github = github;
        this.shares = shares;
        this.explore = explore;
        this.ai = ai;
        this.lab = lab;
        this.sync = sync;
        this.importer = importer;
    }

    public record ProgressBody(@Min(0) int linesCompleted) {
    }

    public record ProgressResponse(int linesCompleted) {
    }

    public record AiBody(@Size(max = LabAiService.MAX_CODE_CHARS * 2) String code, @Size(max = 200) String focus) {
    }

    public record NoteBody(@Size(max = 5000) String note) {
    }

    /** So the browser can refuse a file that is too large before sending it. */
    public record Limits(long maxUploadBytes) {
    }

    @GetMapping("/limits")
    public Limits limits() {
        return new Limits(maxUpload.toBytes());
    }

    @GetMapping("/projects")
    public List<LabService.ProjectDto> list(@CurrentUser AuthUser me) {
        return lab.list(me.id());
    }

    /** multipart/form-data upload: file=<project.zip>, name=..., description=... */
    @PostMapping(path = "/projects", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public LabService.ImportOutcome upload(@CurrentUser AuthUser me,
                                           @RequestParam("file") MultipartFile file,
                                           @RequestParam("name") String name,
                                           @RequestParam(value = "description", required = false) String description)
            throws IOException {
        if (name.isBlank() || name.length() > 120) {
            throw ApiException.badRequest("Name must be 1-120 characters");
        }
        if (description != null && description.length() > 1000) {
            throw ApiException.badRequest("Description must be at most 1000 characters");
        }
        if (file.isEmpty()) {
            throw ApiException.badRequest("Choose a .zip file to upload");
        }
        var imported = read(file);
        return lab.importProject(me.id(), name, description, null, imported);
    }

    public record GitHubBody(@NotBlank @Size(max = 500) String url, @Size(max = 120) String name) {
    }

    /** Imports a public repository from its link. */
    @PostMapping("/projects/github")
    @ResponseStatus(HttpStatus.CREATED)
    public LabService.ImportOutcome fromGitHub(@CurrentUser AuthUser me, @Valid @RequestBody GitHubBody body) throws IOException {
        lab.requireRoomForAnother(me.id());
        GitHubDownloader.Repo repo = GitHubDownloader.parse(body.url());
        Path zip = github.download(repo);
        try {
            String name = body.name() == null || body.name().isBlank() ? repo.name() : body.name();
            return lab.importProject(me.id(), name, null, repo.url(), importer.read(zip));
        } finally {
            Files.deleteIfExists(zip);
        }
    }

    @GetMapping("/projects/{id}/search")
    public LabExploreService.SearchResult search(@CurrentUser AuthUser me, @PathVariable UUID id,
                                                 @RequestParam @Size(max = 200) String q) {
        return explore.search(me.id(), id, q);
    }

    @GetMapping("/projects/{id}/compare/{other}")
    public LabExploreService.Comparison compare(@CurrentUser AuthUser me, @PathVariable UUID id, @PathVariable UUID other) {
        return explore.compare(me.id(), id, other);
    }

    @GetMapping("/projects/{id}/compare/{other}/file")
    public LabExploreService.FileDiff compareFile(@CurrentUser AuthUser me, @PathVariable UUID id, @PathVariable UUID other,
                                                  @RequestParam String path) {
        return explore.diff(me.id(), id, other, path);
    }

    // ---- read-only sharing ------------------------------------------------------------------------

    @GetMapping("/projects/{id}/share")
    public LabShareService.ShareState shareState(@CurrentUser AuthUser me, @PathVariable UUID id) {
        return shares.state(me.id(), id);
    }

    @PostMapping("/projects/{id}/share")
    public LabShareService.ShareState share(@CurrentUser AuthUser me, @PathVariable UUID id) {
        return shares.start(me.id(), id);
    }

    @DeleteMapping("/projects/{id}/share")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unshare(@CurrentUser AuthUser me, @PathVariable UUID id) {
        shares.stop(me.id(), id);
    }

    public record JoinBody(@NotBlank @Size(max = 64) String token) {
    }

    /** Opens a share link. The token travels in the body, so it does not end up in server logs. */
    @PostMapping("/shared")
    public LabShareService.Joined join(@CurrentUser AuthUser me, @Valid @RequestBody JoinBody body) {
        return shares.join(me.id(), body.token());
    }

    @DeleteMapping("/shared/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(@CurrentUser AuthUser me, @PathVariable UUID id) {
        shares.leave(me.id(), id);
    }

    /** Moves the multipart temp file to our own temp file (no copy through memory, whatever its size). */
    private ZipProjectImporter.ImportResult read(MultipartFile file) throws IOException {
        Path tmp = Files.createTempFile("lab-upload-", ".zip");
        try {
            file.transferTo(tmp);
            return importer.read(tmp);
        } finally {
            Files.deleteIfExists(tmp);
        }
    }

    /** Download your progress as a zip to continue on your own computer. */
    @GetMapping("/projects/{id}/progress/export")
    public ResponseEntity<byte[]> exportProgress(@CurrentUser AuthUser me, @PathVariable UUID id) {
        LabSyncService.Export export = sync.export(me.id(), id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(export.fileName()).build().toString())
                .cacheControl(CacheControl.noStore())
                .body(export.zip());
    }

    /** Upload the (zipped) folder you kept typing in; matching lines become your progress. */
    @PostMapping(path = "/projects/{id}/progress/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public LabSyncService.SyncResult importProgress(@CurrentUser AuthUser me, @PathVariable UUID id,
                                                    @RequestParam("file") MultipartFile file) throws IOException {
        if (file.isEmpty()) {
            throw ApiException.badRequest("Choose the .zip of your rebuild folder");
        }
        return sync.sync(me.id(), id, read(file).files());
    }

    @GetMapping("/projects/{id}")
    public LabService.ProjectDetailDto detail(@CurrentUser AuthUser me, @PathVariable UUID id) {
        return lab.detail(me.id(), id);
    }

    /** The "understand this project" view: everything the playground worked out about the upload. */
    @GetMapping("/projects/{id}/insights")
    public ProjectInsights.Insights insights(@CurrentUser AuthUser me, @PathVariable UUID id) {
        return lab.insights(me.id(), id);
    }

    @DeleteMapping("/projects/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@CurrentUser AuthUser me, @PathVariable UUID id) {
        lab.delete(me.id(), id);
    }

    @GetMapping("/files/{id}")
    public LabService.FileDto file(@CurrentUser AuthUser me, @PathVariable UUID id) {
        return lab.file(me.id(), id);
    }

    @PutMapping("/files/{id}/progress")
    public ProgressResponse progress(@CurrentUser AuthUser me, @PathVariable UUID id,
                                     @Valid @RequestBody ProgressBody body) {
        return new ProgressResponse(lab.saveProgress(me.id(), id, body.linesCompleted()));
    }

    @PutMapping("/files/{id}/lines/{line}/note")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void note(@CurrentUser AuthUser me, @PathVariable UUID id, @PathVariable int line,
                     @Valid @RequestBody NoteBody body) {
        lab.saveLineNote(me.id(), id, line, body.note());
    }

    @GetMapping("/files/{id}/lines/{line}/explain")
    public LineExplainer.Explanation explain(@CurrentUser AuthUser me, @PathVariable UUID id, @PathVariable int line) {
        return lab.explain(me.id(), id, line);
    }

    /** Exported names and where the rest of the project uses them. */
    @GetMapping("/files/{id}/symbols")
    public ProjectSymbols.Symbols symbols(@CurrentUser AuthUser me, @PathVariable UUID id) {
        return lab.symbols(me.id(), id);
    }

    /** Whether AI explanations are switched on, and how many the user has left today. */
    @GetMapping("/ai/status")
    public LabAiService.Status aiStatus(@CurrentUser AuthUser me) {
        return ai.status(me.id());
    }

    /** A full AI explanation of a file (or the learner's edited version of it). */
    @PostMapping("/files/{id}/ai-explain")
    public LabAiService.AiExplanation aiExplain(@CurrentUser AuthUser me, @PathVariable UUID id,
                                                @Valid @RequestBody AiBody body) {
        return ai.explain(me.id(), id, body.code(), body.focus());
    }
}
