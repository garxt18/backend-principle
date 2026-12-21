package com.backendprinciple.playground.lab;

import com.backendprinciple.playground.activity.ActivityService;
import com.backendprinciple.playground.common.error.ApiException;
import com.backendprinciple.playground.lab.BuildOrderPlanner.Candidate;
import com.backendprinciple.playground.lab.LabFileRepository.FileSummary;
import com.backendprinciple.playground.lab.ZipProjectImporter.ImportedFile;
import com.backendprinciple.playground.lab.insight.ProjectInsights;
import com.backendprinciple.playground.lab.insight.ProjectSymbols;
import com.backendprinciple.playground.user.User;
import com.backendprinciple.playground.user.UserRepository;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LabService {

    private final LabProjectRepository projects;
    private final LabFileRepository files;
    private final LabFileProgressRepository progress;
    private final LabLineNoteRepository notes;
    private final LabProjectShareRepository shares;
    private final UserRepository users;
    private final ActivityService activity;
    private final LineExplainer explainer;
    private final LabProperties props;
    private final Clock clock;
    /**
     * Finished analyses. The files of a project never change after the upload, so the result stays right; the cache is
     * small because one result can be a few megabytes. Both are keyed by id and read only after the ownership check.
     */
    private final Cache<UUID, ProjectInsights.Insights> insightsCache =
            Caffeine.newBuilder().maximumSize(20).expireAfterAccess(Duration.ofMinutes(15)).build();
    private final Cache<UUID, ProjectSymbols.Symbols> symbolsCache =
            Caffeine.newBuilder().maximumSize(300).expireAfterAccess(Duration.ofMinutes(15)).build();

    public LabService(LabProjectRepository projects, LabFileRepository files, LabFileProgressRepository progress,
                      LabLineNoteRepository notes, LabProjectShareRepository shares, UserRepository users,
                      ActivityService activity, LineExplainer explainer, LabProperties props, Clock clock) {
        this.shares = shares;
        this.users = users;
        this.activity = activity;
        this.notes = notes;
        this.projects = projects;
        this.files = files;
        this.progress = progress;
        this.explainer = explainer;
        this.props = props;
        this.clock = clock;
    }

    // ---- DTOs -------------------------------------------------------------------------------------

    /**
     * @param owned     the current user imported it, so they may delete and share it
     * @param sharedBy  name of the owner when a friend shared it, otherwise null
     * @param sourceUrl GitHub address it was imported from, or null
     */
    public record ProjectDto(UUID id, String name, String description, boolean template, int fileCount,
                             int totalLines, Instant createdAt, ProjectStack stack, String stackLabel, boolean owned,
                             String sharedBy, String sourceUrl) {
    }

    private ProjectDto dto(LabProject p, UUID userId) {
        boolean owned = userId.equals(p.getOwnerId());
        String sharedBy = p.isTemplate() || owned ? null
                : users.findById(p.getOwnerId()).map(User::getDisplayName).orElse("a friend");
        return new ProjectDto(p.getId(), p.getName(), p.getDescription(), p.isTemplate(), p.getFileCount(),
                p.getTotalLines(), p.getCreatedAt(), p.getStack(), p.getStack().label(), owned, sharedBy, p.getSourceUrl());
    }

    public record FileEntryDto(UUID id, String path, String language, FileLayer layer, String layerLabel,
                               FileLayer.Track track, int buildOrder, int lineCount, int linesCompleted, boolean completed) {
    }

    public record LayerDto(FileLayer layer, String label, String why) {
    }

    public record ProjectDetailDto(ProjectDto project, int linesCompleted, int percent, List<LayerDto> layers,
                                   List<FileEntryDto> files) {
    }

    /**
     * @param outline        "before you type": what the file is for and the members it contains
     * @param previousFileId previous file in the same track (backend or frontend)
     * @param positionInTrack 1-based position of this file within its track, out of {@code filesInTrack}
     */
    public record FileDto(UUID id, UUID projectId, String path, String language, FileLayer layer, String layerLabel,
                          String layerWhy, FileLayer.Track track, int buildOrder, int positionInTrack, int filesInTrack,
                          int lineCount, int linesCompleted, List<String> lines, Map<Integer, String> notes,
                          LineExplainer.Outline outline, UUID previousFileId, UUID nextFileId) {
    }

    public record ImportOutcome(ProjectDto project, List<String> skipped) {
    }

    // ---- queries ----------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<ProjectDto> list(UUID userId) {
        return projects.findVisibleTo(userId).stream().map(p -> dto(p, userId)).toList();
    }

    @Transactional(readOnly = true)
    public ProjectDetailDto detail(UUID userId, UUID projectId) {
        LabProject project = visibleProject(userId, projectId);
        Map<UUID, LabFileProgress> byFile = progress.findForProject(userId, projectId).stream()
                .collect(Collectors.toMap(LabFileProgress::getFileId, Function.identity()));
        List<FileEntryDto> entries = new ArrayList<>();
        int done = 0;
        for (FileSummary f : files.findSummaries(projectId)) {
            LabFileProgress p = byFile.get(f.id());
            int lines = p == null ? 0 : p.getLinesCompleted();
            done += lines;
            entries.add(new FileEntryDto(f.id(), f.path(), f.language(), f.layer(), f.layer().label(project.getStack()),
                    f.layer().track(),
                    f.buildOrder(),
                    f.lineCount(), lines, p != null && p.isCompleted()));
        }
        List<LayerDto> layers = entries.stream().map(FileEntryDto::layer).distinct()
                .map(l -> new LayerDto(l, l.label(project.getStack()), l.why(project.getStack()))).toList();
        int percent = project.getTotalLines() == 0 ? 0 : Math.round(done * 100f / project.getTotalLines());
        return new ProjectDetailDto(dto(project, userId), done, percent, layers, entries);
    }

    /** How the whole project is put together: hosting, env vars, git, database, endpoints, AI, files, architecture. */
    @Transactional(readOnly = true)
    public ProjectInsights.Insights insights(UUID userId, UUID projectId) {
        LabProject project = visibleProject(userId, projectId);
        return insightsCache.get(projectId, id -> ProjectInsights.analyze(sources(id), project.getStack()));
    }

    /** The names a file exports and every line in the project that uses them (for the study editor's impact view). */
    @Transactional(readOnly = true)
    public ProjectSymbols.Symbols symbols(UUID userId, UUID fileId) {
        LabFile f = visibleFile(userId, fileId);
        return symbols(f);
    }

    /** For callers that have already checked the file is visible to the user. */
    ProjectSymbols.Symbols symbols(LabFile f) {
        return symbolsCache.get(f.getId(), id -> ProjectSymbols.symbols(sources(f.getProjectId()), id.toString()));
    }

    private List<ProjectInsights.Source> sources(UUID projectId) {
        return files.findByProjectIdOrderByBuildOrder(projectId).stream()
                .map(f -> new ProjectInsights.Source(f.getId().toString(), f.getPath(), f.getContent(), f.getLayer()))
                .toList();
    }

    @Transactional(readOnly = true)
    public FileDto file(UUID userId, UUID fileId) {
        LabFile f = visibleFile(userId, fileId);
        ProjectStack stack = visibleProject(userId, f.getProjectId()).getStack();
        FileLayer.Track track = f.getLayer().track();
        List<FileSummary> siblings = files.findSummaries(f.getProjectId()).stream()
                .filter(s -> s.layer().track() == track).toList();
        UUID prev = null;
        UUID next = null;
        int position = 0;
        for (int i = 0; i < siblings.size(); i++) {
            if (siblings.get(i).id().equals(fileId)) {
                prev = i > 0 ? siblings.get(i - 1).id() : null;
                next = i < siblings.size() - 1 ? siblings.get(i + 1).id() : null;
                position = i + 1;
            }
        }
        int done = progress.findByUserIdAndFileId(userId, fileId).map(LabFileProgress::getLinesCompleted).orElse(0);
        List<String> lines = f.getContent().lines().toList();
        return new FileDto(f.getId(), f.getProjectId(), f.getPath(), f.getLanguage(), f.getLayer(), f.getLayer().label(stack),
                f.getLayer().why(stack), track, f.getBuildOrder(), position, siblings.size(), f.getLineCount(), done, lines,
                notesOf(userId, fileId), explainer.outline(lines, f.getLanguage(), f.getLayer(), f.getPath(), stack), prev, next);
    }

    @Transactional(readOnly = true)
    public LineExplainer.Explanation explain(UUID userId, UUID fileId, int lineNumber) {
        LabFile f = visibleFile(userId, fileId);
        List<String> lines = f.getContent().lines().toList();
        if (lineNumber < 1 || lineNumber > lines.size()) {
            throw ApiException.badRequest("Line number out of range");
        }
        return explainer.explain(lines, lineNumber, f.getLanguage(), f.getLayer(), f.getPath());
    }

    private Map<Integer, String> notesOf(UUID userId, UUID fileId) {
        Map<Integer, String> result = new TreeMap<>();
        notes.findByUserIdAndFileIdOrderByLineNumber(userId, fileId).forEach(n -> result.put(n.getLineNumber(), n.getNote()));
        return result;
    }

    // ---- commands ---------------------------------------------------------------------------------

    /** Saves (or, with blank text, deletes) the learner's own explanation of a line. */
    @Transactional
    public void saveLineNote(UUID userId, UUID fileId, int lineNumber, String text) {
        LabFile f = visibleFile(userId, fileId);
        if (lineNumber < 1 || lineNumber > f.getLineCount()) {
            throw ApiException.badRequest("Line number out of range");
        }
        var existing = notes.findByUserIdAndFileIdAndLineNumber(userId, fileId, lineNumber);
        if (text == null || text.isBlank()) {
            existing.ifPresent(notes::delete);
            return;
        }
        LabLineNote note = existing.orElseGet(() -> new LabLineNote(userId, fileId, lineNumber));
        note.write(text.strip(), clock.instant());
        notes.save(note);
    }

    @Transactional
    public int saveProgress(UUID userId, UUID fileId, int linesCompleted) {
        LabFile f = visibleFile(userId, fileId);
        LabFileProgress p = progress.findByUserIdAndFileId(userId, fileId)
                .orElseGet(() -> new LabFileProgress(userId, fileId));
        p.record(linesCompleted, f.getLineCount(), clock.instant());
        progress.save(p);
        return p.getLinesCompleted();
    }

    @Transactional
    public ImportOutcome importProject(UUID userId, String name, String description, String sourceUrl,
                                       ZipProjectImporter.ImportResult imported) {
        requireRoomForAnother(userId);
        if (imported.files().isEmpty()) {
            throw ApiException.badRequest("No source files found in the zip (.java, .yml, .xml, .sql, ...)");
        }
        LabProject project = saveProject(userId, null, name, description, LabProject.SourceKind.UPLOAD, imported.files());
        project.setSourceUrl(sourceUrl);
        activity.record(userId, ActivityService.Kind.IMPORT, "Playground", project.getStack().label());
        return new ImportOutcome(dto(project, userId), imported.skipped());
    }

    /** Also asked before a download from GitHub starts, so nobody waits for one that would be refused. */
    @Transactional(readOnly = true)
    public void requireRoomForAnother(UUID userId) {
        if (projects.countByOwnerId(userId) >= props.maxProjectsPerUser()) {
            throw ApiException.conflict("You can keep at most " + props.maxProjectsPerUser()
                    + " projects - delete one first");
        }
    }

    /** Shared by uploads and template seeding: classify, order, persist. */
    LabProject saveProject(UUID ownerId, String slug, String name, String description, LabProject.SourceKind kind,
                           List<ImportedFile> imported) {
        LabProject project = new LabProject(ownerId, slug, name.strip(), description, kind, clock.instant());
        ProjectStack stack = ProjectStack.detect(imported);
        project.setStack(stack);
        List<Candidate> ordered = BuildOrderPlanner.order(imported.stream()
                .map(f -> new Candidate(f.path(), FileClassifier.layer(f.path(), f.content(), stack), f.content()))
                .toList());
        List<LabFile> entities = new ArrayList<>(ordered.size());
        int totalLines = 0;
        for (int i = 0; i < ordered.size(); i++) {
            Candidate c = ordered.get(i);
            LabFile file = new LabFile(project.getId(), c.path(), FileClassifier.language(c.path()), c.layer(), i, c.content());
            totalLines += file.getLineCount();
            entities.add(file);
        }
        project.setStats(entities.size(), totalLines);
        projects.save(project);
        files.saveAll(entities);
        return project;
    }

    @Transactional
    public void delete(UUID userId, UUID projectId) {
        LabProject p = projects.findById(projectId)
                .filter(x -> !x.isTemplate() && x.getOwnerId().equals(userId))
                .orElseThrow(() -> ApiException.notFound("Project"));
        insightsCache.invalidate(projectId);
        projects.delete(p); // files and progress go with it (ON DELETE CASCADE)
    }

    // ---- ownership checks -------------------------------------------------------------------------

    LabProject visibleProject(UUID userId, UUID projectId) {
        // Someone else's private project answers 404, not 403, so ids cannot be probed.
        return projects.findById(projectId)
                .filter(p -> p.isTemplateOrOwnedBy(userId) || shares.existsByProjectIdAndUserId(projectId, userId))
                .orElseThrow(() -> ApiException.notFound("Project"));
    }

    LabFile visibleFile(UUID userId, UUID fileId) {
        LabFile f = files.findById(fileId).orElseThrow(() -> ApiException.notFound("File"));
        visibleProject(userId, f.getProjectId());
        return f;
    }
}
