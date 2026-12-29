# My Notes
Private, owner-only Markdown knowledge base in the existing portfolio.
Canonical production route when deployed: https://www.vagoel.com/tools/notes.

## Architecture
- Domain contract: model.mjs (schema version, validation, note revision, Markdown/JSON).
- Service: service.mjs. The service consumes the NotesRepository contract; no Cloudflare types or SQL escape the storage layer.
- Adapters: repository.mjs (memory fixture), sql-repository.mjs (parameterized SQLite adapter and D1 HTTP transport only). The local SQLite and in-memory adapters run the identical conformance and export/import tests.
- Storage: schema.sql, a plain SQLite table. D1 is chosen for the first production adapter only; a PostgreSQL, local filesystem or object store adapter can implement the same API. Rows contain standard values and JSON arrays.
- UI: shared palette and theme with the portfolio Tools and Analytics; client-side Markdown renderer with HTML and remote images disabled. The fuzzy search worker runs in the local browser, not a server or AI. A single accessible Spotlight-style combobox handles free-text search and fuzzy tag suggestions, selected tags are exact AND filters, and a trailing # query narrows tags while preserving earlier search text. Bounded suggestion overlays and compact removable chips replace the former scrolling tag wall; no network reads on keystrokes. The browser progressively fetches 50 records per page and renders up to 80 list entries at a time; searching does not send a request per keystroke.
- **Share → Private link:** /tools/notes/note/<uuid>.md still requires the owner session.
- **Share → Public link:** explicitly creates a 256-bit random bearer URL /tools/notes/share/<token>.md. Anyone holding it may GET/HEAD the latest raw Markdown, including title, description, tags, references and content, without a login or script execution. Only this exact route bypasses the owner check. No index, no caching, no HTML or remote resources, no note ID or app/internal metadata. The owner can revoke it immediately; trash also revokes it permanently, and restoring never reactivates old URLs. A recipient can still retain content they already read. Do not share sensitive notes. Public bearer links must be treated as secrets and are not included in ordinary note lists, exports, backups or imports. No preexisting note is shared automatically.
- Portable export: Markdown front matter, selected/all context packs and versioned complete JSON backup. JSON import validates the full archive, inserts only missing stable IDs, never overwrites existing notes or resets revisions, and can safely be retried. Export/import excludes no data in complete JSON (including Trash); Markdown context packs exclude Trash.
- Data stays out of Git, public static assets, analytics and deploy previews. No external images, tracking, AI service or always-on server. Browser preference uses existing shared theme; private note contents are not saved to localStorage.
- Updates use optimistic revision checks so a stale Mac/iPhone cannot silently overwrite a newer note. Trash is recoverable. Note bodies are capped at 32,768 characters; backups import up to 10,000 records and 20 MB per file. Large libraries are paginated. Full-text search is offline after loading the owner-authorized index.

## Local development/validation
Run npm ci, npm test, npm run build and npm run typecheck at the repository root. Build scripts produce the private browser and worker bundles before test/build; bundles are ignored by Git. No dev server or public network is needed for the tests.
The local Playwright script scripts/test-my-notes.cjs intercepts all requests, uses synthetic notes and in-memory storage, and never touches the live site. Set PLAYWRIGHT_PACKAGE and PLAYWRIGHT_BROWSERS_PATH to the installed approved Playwright harness, NOTES_BROWSER to chromium/firefox/webkit and NOTES_SCREENSHOTS=1 for local screenshots.
The D1 REST adapter is tested against a local SQLite implementation, not a live D1 account. Production provisioning and connected smoke tests require approval.

## Production setup (not performed by the local implementation)
1. Verify Cloudflare Workers Free/D1 allowance and Netlify current plan/remaining quotas. Do not enable paid plans or automatic recharge.
2. Create a dedicated D1 database for Notes and apply schema.sql once through an authorized migration. Existing production database: apply migrations/001-public-links.sql once before deploying public sharing. Fresh database: apply schema.sql followed by this migration. Verify zero existing share rows and unchanged note count. No schema migration runs from a request.
3. Set the production-only Netlify secrets NOTES_D1_ACCOUNT_ID, NOTES_D1_DATABASE_ID and NOTES_D1_TOKEN (least-privileged D1 edit token, no Global API key; existing owner identity is DLD_OWNER_EMAIL). Confirm account scope before granting access; do not use existing rental or analytics credentials. Do not put secrets in source, command logs or client code.
4. Merge the reviewed feature branch and verify the authenticated owner route, CRUD with a synthetic test note, export, Markdown, and signed-out 401/other-account 403. Verify production deploy's existing routes still work.
5. Delete the merged temporary branch. No further deploy is required to edit notes.

## Migration
Use the complete JSON backup (schema=1) as the provider-neutral source. ValidateBackup preserves UUIDs, exact Markdown, tags, links, flags, timestamps and revisions. Implement NotesRepository against the destination provider, run the same tests, then import into an empty target, verify counts and data equality, and switch the adapter only after a successful read/write smoke test. Keep the old store intact until migration verification. Recovery on D1 Free includes provider point-in-time recovery; independent user-exported JSON remains the portable backup.
