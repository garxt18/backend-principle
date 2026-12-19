-- Optional AI explanations in the Rebuild Lab. Only used when an AI key is configured
-- (ANTHROPIC_API_KEY or GEMINI_API_KEY); without one the playground uses its free rule-based explainer.

-- Same code + same question = same answer, so answers are cached and paid for once.
CREATE TABLE lab_ai_explanations (
    cache_key   VARCHAR(64) PRIMARY KEY,           -- SHA-256 of provider, model, question and code
    provider    VARCHAR(20)  NOT NULL,
    model       VARCHAR(80)  NOT NULL,
    explanation TEXT         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- How many AI answers each user asked for per day, so one person cannot run up the bill.
CREATE TABLE lab_ai_usage (
    user_id    UUID    NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    usage_date DATE    NOT NULL,
    requests   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, usage_date)
);
