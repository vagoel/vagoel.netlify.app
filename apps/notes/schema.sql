-- Portable SQLite schema; migrations are explicit and never run on web requests.
CREATE TABLE IF NOT EXISTS notes (
 id TEXT PRIMARY KEY NOT NULL,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 content TEXT NOT NULL,
 tags TEXT NOT NULL,
 links TEXT NOT NULL,
 pinned INTEGER NOT NULL CHECK (pinned IN (0,1)),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 version INTEGER NOT NULL CHECK(version >= 1),
 deleted_at TEXT
);
