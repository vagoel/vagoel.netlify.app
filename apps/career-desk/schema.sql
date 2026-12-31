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
