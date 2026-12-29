# Tech Stack Builder

Private, manually curated technology registry and reusable project blueprints at `/tools/tech-stack`.

- Browse responsive Registry and Blueprint card galleries; select a blueprint to open the full editor and Markdown preview; add and edit technologies in a focused side drawer. Classify technologies in several editable categories; record purpose, links, versions, tags, experience, use/avoid guidance and licensing/cost notes.
- Archive and restore technologies or blueprints, or permanently delete either after an explicit confirmation. Deleting a registry record retains independent snapshots in saved blueprints, marked as deleted from the registry and no longer refreshable. Deleting a blueprint removes only that blueprint. No database migration is needed.
- Choose one or many technologies per classification. A saved blueprint stores a snapshot of each selected technology, with explicit project-specific version, rationale and integration notes. Refresh snapshots explicitly when wanted.
- Build new-project or migration instructions, copy/download deterministic Markdown, or export a versioned JSON backup. Import combines records by their stable identities without overwriting existing records.
- The shared unified search supports fuzzy text, classification/tag/technology/mode suggestions, removable exact filter chips, and keyboard navigation. Type # for filter suggestions. Search is local in a worker, with exact matches ahead of fuzzy results. There is no AI API or external search dependency.

## Persistence and portability

The model and service are provider-neutral; repository adapters implement `get()` and revision-checked `replace(next, expected)`. Memory and SQL implementations share the same logical JSON schema. A single owner workspace record is atomic, making multi-entity changes and backup restoration safe against concurrent writes. Revisions prevent stale clients from overwriting changes. The 1.4 MB UTF-8 cap keeps the workspace below D1's per-row limit. If the registry approaches that limit, migrate the same logical model to normalized tables with a transactional repository; the UI, service, and export format need not change. Export JSON regularly for a portable backup.

## Deployment

The tool uses the shared owner authorization gateway and private no-store responses; private assets and API are not served to anonymous visitors. Changes require the canonical same-origin request. It does not place registry contents or credentials in Git or the public portfolio bundle.

Provision an empty dedicated Cloudflare D1 database only after owner approval, apply `schema.sql`, and configure production-only Netlify variables `STACK_D1_ACCOUNT_ID`, `STACK_D1_DATABASE_ID`, and `STACK_D1_TOKEN` with a narrowly scoped D1 token. The first authenticated request returns the default editable classifications and no actual technologies or blueprints until the owner adds them. Deploy previews do not need production storage. Never commit a token or production data.

## Validation

`npm test` builds the local bundles and checks model, service, repository, and owner-only gateway behavior. `scripts/test-tech-stack.cjs` uses synthetic data in an intercepted browser context without a server, production credentials, or external network calls. Set `PLAYWRIGHT_PACKAGE` and `PLAYWRIGHT_BROWSERS_PATH` to the installed Playwright package and browsers, then run with `STACK_BROWSER=chromium`, `firefox`, or `webkit`. It tests registry/blueprint edits, snapshots, search, backup, layouts, theme motion, and privacy.
