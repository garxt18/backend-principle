package com.backendprinciple.playground.lab;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface LabProjectRepository extends JpaRepository<LabProject, UUID> {

    /** Templates, the user's own projects and those shared with them. */
    @Query("""
            select p from LabProject p where p.ownerId is null or p.ownerId = :userId
              or p.id in (select s.projectId from LabProjectShare s where s.userId = :userId)
            order by p.ownerId nulls first, p.createdAt desc""")
    List<LabProject> findVisibleTo(UUID userId);

    long countByOwnerId(UUID ownerId);

    Optional<LabProject> findByShareToken(String shareToken);

    @Query("select p from LabProject p where p.ownerId is null")
    List<LabProject> findAllTemplates();

    @Query("select p from LabProject p where p.ownerId is null and p.slug = :slug")
    Optional<LabProject> findTemplate(String slug);
}
