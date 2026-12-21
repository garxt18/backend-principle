package com.backendprinciple.playground.planner;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** One thing to do on one day. The subtasks belong to the task: they are saved and deleted with it. */
@Entity
@Table(name = "planner_tasks")
public class PlannerTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 2000)
    private String notes;

    @Column(length = 500)
    private String link;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "due_time")
    private LocalTime dueTime;

    @Column(name = "done_at")
    private Instant doneAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @OneToMany(mappedBy = "task", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex")
    private List<PlannerSubtask> subtasks = new ArrayList<>();

    protected PlannerTask() {
    }

    PlannerTask(UUID userId, Instant createdAt) {
        this.userId = userId;
        this.createdAt = createdAt;
    }

    void update(String title, String notes, String link, LocalDate dueDate, LocalTime dueTime) {
        this.title = title;
        this.notes = notes;
        this.link = link;
        this.dueDate = dueDate;
        this.dueTime = dueTime;
    }

    void replaceSubtasks(List<PlannerService.SubtaskInput> wanted) {
        subtasks.clear();
        for (int i = 0; i < wanted.size(); i++) {
            subtasks.add(new PlannerSubtask(this, wanted.get(i).title().strip(), wanted.get(i).done(), i));
        }
    }

    void markDone(Instant at) {
        this.doneAt = at;
    }

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public String getNotes() { return notes; }
    public String getLink() { return link; }
    public LocalDate getDueDate() { return dueDate; }
    public LocalTime getDueTime() { return dueTime; }
    public Instant getDoneAt() { return doneAt; }
    public List<PlannerSubtask> getSubtasks() { return subtasks; }
}
