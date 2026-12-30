-- Each learning is independently stored, avoiding a single D1 row size limit.
CREATE TABLE IF NOT EXISTS learning_records (
 id TEXT PRIMARY KEY,
 canonical TEXT UNIQUE,
 fingerprint TEXT NOT NULL UNIQUE,
 revision INTEGER NOT NULL CHECK (revision >= 1),
 data TEXT NOT NULL
);
