# LinkedIn Learning (private)
Owner-only personal learning library; no connection to or writing to LinkedIn. All post content is provided by the owner through manual CRUD or a portable JSON import. Do not store real records, private URLs, tokens or exported data in the portfolio repository.

The route is /tools/linkedin-learning. It uses the portfolio shared owner auth, shell, theme, card and unified-search primitives. All filters and fuzzy search run locally; large imports and reads are paged. Local-only layout preference is separate from private record storage. No paid AI API, external trackers, live social embed, external avatar request, or automated URL fetching.

## Storage: owner-approved setup only
Before production release, create a separate Cloudflare D1 database and execute schema.sql. Set Netlify function environment variables LEARNING_D1_ACCOUNT_ID, LEARNING_D1_DATABASE_ID, and LEARNING_D1_TOKEN with least-privilege, environment-scoped server-side credentials (never expose the values in Git or browser). Missing config fails closed. The logical data/service layer supports any SQL adapter implementing list/get/find/insert/update/delete, plus a synthetic in-memory repository for local tests. Independently versioned records avoid a single huge workspace row. D1 quotas/limits are subject to the owner's plan; do not upgrade paid service automatically.

## Portable interchange
A JSON file may be an array of entries, or a versioned object:
```json
{"schema":1,"records":[{"author":"Synthetic Example","title":"Example learning","postUrl":"","content":"Optional pasted text","summary":"Personal notes","tags":["architecture"],"activity":["manual"],"links":[{"label":"Example","url":"https://example.test","source":"manual"}],"capturedAt":"2026-01-01T00:00:00Z","reviewed":false,"completeness":"unverified"}]}
```
Optional fields: id, authorUrl, reaction, publishedAt (or postedAge), updatedAt, completenessNote (capture evidence/limitations). Activity accepts reacted/reposted/manual, resource sources post/comment/manual. completeness accepts complete/partial/unverified; bounded descriptive capture evidence is preserved as completenessNote and conservatively mapped to partial. Import matches canonical LinkedIn activity IDs, short or exact URLs, and a normalized author/content fingerprint. Original URLs remain untouched in displayed data. Existing curated text, review state and ID win; missing fields plus tags, links and activity are merged. Relative dates remain relative rather than being fabricated. Unsupported links, malformed data and cross-origin writes are rejected. All records (including imports) can be edited, reviewed or deleted individually, with version checks and explicit delete confirmation. Exports include Markdown and JSON for migration.

Run npm test and npm run build. Browser tests use the synthetic repository and intercepted private routes, no production calls, ports or credentials. Configure PLAYWRIGHT_PACKAGE and PLAYWRIGHT_BROWSERS_PATH in the approved project folder and run scripts/test-linkedin-learning.cjs with LEARNING_BROWSER=chromium/firefox/webkit. Set LEARNING_SCREENSHOTS=1 for local screenshots within ignored .scratch.
