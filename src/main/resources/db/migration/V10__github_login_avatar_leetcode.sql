-- =====================================================================
-- V10: "Continue with GitHub", a profile picture and a linked LeetCode profile.
--
-- The roadmap, topic progress and resource tables of V1-V9 are no longer used by the app.
-- They stay as they are, so nothing anybody saved in them is lost.
-- =====================================================================
ALTER TABLE users
    ADD COLUMN github_subject    VARCHAR(255) UNIQUE, -- GitHub's numeric account id: stable even if the username changes
    ADD COLUMN avatar            TEXT,                -- "face:<number>" (drawn by the site) or a small data:image/... picture
    ADD COLUMN leetcode_username VARCHAR(40);
