-- Apply explicitly before deploying the share feature. Existing notes remain unchanged.
CREATE TABLE IF NOT EXISTS note_shares (
 note_id TEXT PRIMARY KEY NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
 token TEXT NOT NULL UNIQUE CHECK(length(token)=64 AND token NOT GLOB '*[^0-9a-f]*')
);
-- Trash invalidates the link permanently; restoring a note never resurfaces it.
CREATE TRIGGER IF NOT EXISTS notes_revoke_share_after_trash
AFTER UPDATE OF deleted_at ON notes
WHEN NEW.deleted_at IS NOT NULL
BEGIN
 DELETE FROM note_shares WHERE note_id=NEW.id;
END;
