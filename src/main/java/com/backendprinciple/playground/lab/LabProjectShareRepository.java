package com.backendprinciple.playground.lab;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface LabProjectShareRepository extends JpaRepository<LabProjectShare, Long> {

    boolean existsByProjectIdAndUserId(UUID projectId, UUID userId);

    @Query("""
            select u.displayName from User u
            where u.id in (select s.userId from LabProjectShare s where s.projectId = :projectId) order by u.displayName""")
    List<String> namesOfReaders(UUID projectId);

    @Modifying
    @Query("delete from LabProjectShare s where s.projectId = :projectId")
    void deleteForProject(UUID projectId);

    @Modifying
    @Query("delete from LabProjectShare s where s.projectId = :projectId and s.userId = :userId")
    void deleteForReader(UUID projectId, UUID userId);
}
