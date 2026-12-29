-- Dedicated database. Portable logical entities are serialized to a single
-- versioned record to guarantee atomic cross-entity updates for one owner.
CREATE TABLE IF NOT EXISTS stack_workspace (
 id TEXT PRIMARY KEY NOT NULL CHECK(id='owner'),
 revision INTEGER NOT NULL CHECK(revision >= 1),
 data TEXT NOT NULL
);
