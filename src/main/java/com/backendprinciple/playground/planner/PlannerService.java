package com.backendprinciple.playground.planner;

import com.backendprinciple.playground.activity.ActivityService;
import com.backendprinciple.playground.common.error.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The to-do list on the home page: tasks with a date, an optional time and subtasks. Everything is private to its owner. */
@Service
public class PlannerService {

    private static final int MAX_TASKS = 5000;
    private static final int MAX_DAYS = 62;

    private final PlannerTaskRepository tasks;
    private final ActivityService activity;
    private final Clock clock;

    public PlannerService(PlannerTaskRepository tasks, ActivityService activity, Clock clock) {
        this.tasks = tasks;
        this.activity = activity;
        this.clock = clock;
    }

    public record SubtaskInput(String title, boolean done) {
    }

    public record TaskInput(String title, String notes, String link, LocalDate dueDate, LocalTime dueTime, List<SubtaskInput> subtasks) {
    }

    public record TaskDto(Long id, String title, String notes, String link, LocalDate dueDate, LocalTime dueTime,
                          Instant doneAt, List<SubtaskInput> subtasks) {
        static TaskDto from(PlannerTask t) {
            return new TaskDto(t.getId(), t.getTitle(), t.getNotes(), t.getLink(), t.getDueDate(), t.getDueTime(), t.getDoneAt(),
                    t.getSubtasks().stream().map(s -> new SubtaskInput(s.getTitle(), s.isDone())).toList());
        }
    }

    @Transactional(readOnly = true)
    public List<TaskDto> list(UUID userId, LocalDate from, LocalDate to) {
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) > MAX_DAYS) {
            throw ApiException.badRequest("Ask for at most " + MAX_DAYS + " days, first day first");
        }
        return tasks.findForDays(userId, from, to).stream().map(TaskDto::from).toList();
    }

    @Transactional
    public TaskDto create(UUID userId, TaskInput in) {
        if (tasks.countByUserId(userId) >= MAX_TASKS) {
            throw ApiException.conflict("Your to-do list is full - delete some old tasks first");
        }
        return TaskDto.from(tasks.save(apply(new PlannerTask(userId, clock.instant()), in)));
    }

    @Transactional
    public TaskDto update(UUID userId, Long id, TaskInput in) {
        return TaskDto.from(apply(own(userId, id), in));
    }

    @Transactional
    public TaskDto setDone(UUID userId, Long id, boolean done) {
        PlannerTask task = own(userId, id);
        if (done && task.getDoneAt() == null) {
            task.markDone(clock.instant());
            activity.record(userId, ActivityService.Kind.TASK, "To-do", null); // the title is private
        } else if (!done) {
            task.markDone(null);
        }
        return TaskDto.from(task);
    }

    @Transactional
    public void delete(UUID userId, Long id) {
        tasks.delete(own(userId, id));
    }

    private PlannerTask own(UUID userId, Long id) {
        return tasks.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Task"));
    }

    private static PlannerTask apply(PlannerTask task, TaskInput in) {
        task.update(in.title().strip(), blankToNull(in.notes()), blankToNull(in.link()), in.dueDate(), in.dueTime());
        task.replaceSubtasks(in.subtasks() == null ? List.of() : in.subtasks());
        return task;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }
}
