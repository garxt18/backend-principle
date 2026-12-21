package com.backendprinciple.playground.planner;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "planner_subtasks")
public class PlannerSubtask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "task_id")
    private PlannerTask task;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false)
    private boolean done;

    @Column(name = "order_index", nullable = false)
    private int orderIndex;

    protected PlannerSubtask() {
    }

    PlannerSubtask(PlannerTask task, String title, boolean done, int orderIndex) {
        this.task = task;
        this.title = title;
        this.done = done;
        this.orderIndex = orderIndex;
    }

    public String getTitle() { return title; }
    public boolean isDone() { return done; }
}
