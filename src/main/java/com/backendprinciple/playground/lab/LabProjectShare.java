package com.backendprinciple.playground.lab;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** "This person may read that project": written when they open its share link. */
@Entity
@Table(name = "lab_project_shares")
public class LabProjectShare {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "project_id", nullable = false)
    private UUID projectId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected LabProjectShare() {
    }

    public LabProjectShare(UUID projectId, UUID userId, Instant createdAt) {
        this.projectId = projectId;
        this.userId = userId;
        this.createdAt = createdAt;
    }
}
