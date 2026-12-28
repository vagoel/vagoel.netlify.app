# Abu Dhabi Research Desk

Canonical same-origin URL: `https://www.vagoel.com/abudhabi/realEstate/txns`

Source: the private `vagoel/adrec-research-desk` repository and its separate Netlify project. The independent project prepares the current, validated ADREC CSV as versioned Parquet, builds both standalone and mounted app entry bundles, and deploys on its own GitHub pushes. This site does not duplicate the data or need a new database, Cloudflare bucket, downloader or DNS record.

The `adrec-mount` Edge Function intercepts only the exact mount and descendants, enforces the existing Netlify owner identity, and reads explicitly allowed HTML, JS/CSS/WASM assets, manifest, versioned Parquet and signed DuckDB extensions from the fixed ADREC origin. Reads use a separate random read-only-in-effect service token; Netlify environment variable `ADREC_MOUNT_TOKEN` belongs only in the intended production and branch preview runtime configuration, never source or frontend. ADREC independently validates the token only for specific GET/HEAD paths on its production host; its signed staging API is not available through this mount. Private/no-store headers and streamed byte ranges are preserved. No cookies, authorization headers, upstream redirects or raw error text are forwarded.

The portfolio and Dubai dashboard are unchanged. Owner login preserves the canonical address; signed-out or non-owner navigation/data requests are denied. Existing Netlify Access owner identity uses `DLD_OWNER_EMAIL` for both desks.

## Verification

Run `node --test netlify/lib/*.test.mjs` and `npm run build`. The tests cover both desks, authentication, paths, host restrictions, ranges, methods, upstream errors and credential isolation.
