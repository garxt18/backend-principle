package com.backendprinciple.playground.planner;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface PlannerTaskRepository extends JpaRepository<PlannerTask, Long> {

    /** The days asked for, plus everything older that is still open. Subtasks are fetched in the same query. */
    @Query("""
            select distinct t from PlannerTask t left join fetch t.subtasks
            where t.userId = :userId and t.dueDate <= :to and (t.dueDate >= :from or t.doneAt is null)
            order by t.dueDate, t.dueTime nulls last, t.id""")
    List<PlannerTask> findForDays(UUID userId, LocalDate from, LocalDate to);

    /** Asking with the user id means somebody else's task is simply "not found". */
    Optional<PlannerTask> findByIdAndUserId(Long id, UUID userId);

    long countByUserId(UUID userId);
}
