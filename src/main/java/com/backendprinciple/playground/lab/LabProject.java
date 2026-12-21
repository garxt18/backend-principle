package com.backendprinciple.playground.lab;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Persistable;

/** A codebase to rebuild. ownerId == null means a shared template everybody can see. */
@Entity
@Table(name = "lab_projects")
public class LabProject implements Persistable<UUID> {

    public enum SourceKind { TEMPLATE, UPLOAD }

    @Id
    private UUID id;

    @Column(name = "owner_id")
    private UUID ownerId;

    private String slug;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 1000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_kind", nullable = false)
    private SourceKind sourceKind;

    @Column(name = "file_count", nullable = false)
    private int fileCount;

    @Column(name = "total_lines", nullable = false)
    private int totalLines;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ProjectStack stack = ProjectStack.SPRING;

    /** The GitHub address it was imported from; null for zip uploads. */
    @Column(name = "source_url", length = 500)
    private String sourceUrl;

    /** The secret part of the share link; null = nobody else can open the project. */
    @Column(name = "share_token", length = 64)
    private String shareToken;

    /** We choose the id ourselves, so without this Spring Data would SELECT before every INSERT to see if the row exists. */
    @Transient
    private boolean isNew;

    protected LabProject() {
    }

    public LabProject(UUID ownerId, String slug, String name, String description, SourceKind sourceKind,
                      Instant createdAt) {
        this.id = UUID.randomUUID();
        this.isNew = true;
        this.ownerId = ownerId;
        this.slug = slug;
        this.name = name;
        this.description = description;
        this.sourceKind = sourceKind;
        this.createdAt = createdAt;
    }

    public boolean isTemplate() {
        return ownerId == null;
    }

    /** Templates are open to everyone. People the project is shared with are checked in {@link LabService}. */
    public boolean isTemplateOrOwnedBy(UUID userId) {
        return isTemplate() || ownerId.equals(userId);
    }

    /** New wording for an example; its files and everybody's progress on it stay. */
    void describe(String name, String description) {
        this.name = name;
        this.description = description;
    }

    public void setStats(int fileCount, int totalLines) {
        this.fileCount = fileCount;
        this.totalLines = totalLines;
    }

    @PostPersist
    void saved() {
        isNew = false;
    }

    @Override
    public UUID getId() { return id; }
    @Override
    public boolean isNew() { return isNew; }
    public UUID getOwnerId() { return ownerId; }
    public String getSlug() { return slug; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public SourceKind getSourceKind() { return sourceKind; }
    public int getFileCount() { return fileCount; }
    public int getTotalLines() { return totalLines; }
    public Instant getCreatedAt() { return createdAt; }
    public ProjectStack getStack() { return stack; }
    public void setStack(ProjectStack stack) { this.stack = stack; }
    public String getSourceUrl() { return sourceUrl; }
    public void setSourceUrl(String sourceUrl) { this.sourceUrl = sourceUrl; }
    public String getShareToken() { return shareToken; }
    public void setShareToken(String shareToken) { this.shareToken = shareToken; }
}
