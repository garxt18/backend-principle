-- =====================================================================
-- V9: import from GitHub, read-only sharing, a daily planner, learning
-- links per topic, and an activity log for the admin dashboard.
-- =====================================================================

-- Where an imported project came from (null for zip uploads), and the secret part of its share link (null = private).
ALTER TABLE lab_projects ADD COLUMN source_url  VARCHAR(500);
ALTER TABLE lab_projects ADD COLUMN share_token VARCHAR(64) UNIQUE;

-- People who opened a share link. They can read the project; only the owner can change or delete it.
CREATE TABLE lab_project_shares (
    id         BIGSERIAL   PRIMARY KEY,
    project_id UUID        NOT NULL REFERENCES lab_projects (id) ON DELETE CASCADE,
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT ux_lab_project_shares UNIQUE (project_id, user_id)
);
CREATE INDEX ix_lab_project_shares_user ON lab_project_shares (user_id);

-- Videos and docs for one topic, as JSON: [{"title","url","channel","language","kind"}]
ALTER TABLE topics ADD COLUMN links TEXT;

-- Daily planner (the older study_plans tables belong to the removed "Planly" and stay untouched).
CREATE TABLE planner_tasks (
    id         BIGSERIAL    PRIMARY KEY,
    user_id    UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      VARCHAR(200) NOT NULL,
    notes      VARCHAR(2000),
    link       VARCHAR(500),
    due_date   DATE         NOT NULL,
    due_time   TIME,
    done_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ  NOT NULL
);
CREATE INDEX ix_planner_tasks_user_date ON planner_tasks (user_id, due_date);

CREATE TABLE planner_subtasks (
    id          BIGSERIAL    PRIMARY KEY,
    task_id     BIGINT       NOT NULL REFERENCES planner_tasks (id) ON DELETE CASCADE,
    title       VARCHAR(200) NOT NULL,
    done        BOOLEAN      NOT NULL DEFAULT FALSE,
    order_index INT          NOT NULL
);
CREATE INDEX ix_planner_subtasks_task ON planner_subtasks (task_id, order_index);

-- What people open and finish. Only fixed kinds and sections, never notes, code or project names.
CREATE TABLE user_activity (
    id      BIGSERIAL    PRIMARY KEY,
    user_id UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind    VARCHAR(20)  NOT NULL,
    section VARCHAR(40)  NOT NULL,
    detail  VARCHAR(160),
    at      TIMESTAMPTZ  NOT NULL
);
CREATE INDEX ix_user_activity_user_at ON user_activity (user_id, at DESC);
CREATE INDEX ix_user_activity_at ON user_activity (at);
