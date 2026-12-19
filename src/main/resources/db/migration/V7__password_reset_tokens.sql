-- =====================================================================
-- V7: "Forgot password". A reset link carries a random token; like refresh
-- tokens we store only its SHA-256 hash, so a leaked backup cannot be used
-- to reset anyone's password. Each token works once and expires quickly.
-- (Planly was removed from the app; its tables are left untouched so no
-- data is lost if it comes back.)
-- =====================================================================
CREATE TABLE password_reset_tokens (
    id          UUID        PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash  VARCHAR(64) NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_password_reset_tokens_user ON password_reset_tokens (user_id);
