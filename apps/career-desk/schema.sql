-- Isolated private workspace; structured portable JSON with optimistic concurrency.
CREATE TABLE IF NOT EXISTS career_records (
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL CHECK(kind IN ('profile','opportunity')),
 canonical TEXT UNIQUE,
 external_key TEXT UNIQUE,
 revision INTEGER NOT NULL CHECK(revision >= 1),
 updated_at TEXT NOT NULL,
 data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS career_kind_id ON career_records(kind,id);

-- Additive, backward-compatible isolation. The original table is reserved for
-- the authenticated portfolio owner's existing trial; it is never queried by
-- an invited account. Every invited user's records and unique keys are scoped
-- by their confirmed, immutable identity-provider subject.
CREATE TABLE IF NOT EXISTS career_workspace_accounts (
 workspace_id TEXT PRIMARY KEY CHECK(workspace_id LIKE 'identity:%'),
 email TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS career_user_records (
 workspace_id TEXT NOT NULL REFERENCES career_workspace_accounts(workspace_id),
 id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('profile','opportunity')),
 canonical TEXT,
 external_key TEXT,
 revision INTEGER NOT NULL CHECK(revision >= 1),
 updated_at TEXT NOT NULL,
 data TEXT NOT NULL,
 PRIMARY KEY(workspace_id,id),
 UNIQUE(workspace_id,canonical),
 UNIQUE(workspace_id,external_key)
);
CREATE INDEX IF NOT EXISTS career_user_kind_id ON career_user_records(workspace_id,kind,id);
