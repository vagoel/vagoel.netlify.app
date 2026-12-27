# Dubai analytics: same-origin private dashboard

`https://www.vagoel.com/dubai/realEstate/txns` is served by the route-specific Netlify Edge Function, not a 302 redirect to the Worker. Google DNS remains unchanged. Public website paths are not handled by the gateway. An unauthenticated top-level visit uses Netlify Team Login and returns to this exact URL; data and asset requests without a verified session get 401. The function additionally checks `context.user.email` against the configured owner email. No data is available to other team members or the public.

The gateway uses signed, read-only S3 requests directly to the private Cloudflare R2 bucket. It streams allowlisted objects only, preserves HEAD and byte ranges for DuckDB, never forwards cookies to R2, never returns upstream credentials or redirect responses, and disables shared caching. The existing Cloudflare Worker remains separately protected and unchanged.

## Runtime settings (Netlify project environment variables, no values in repo)

- `DLD_OWNER_EMAIL`: exact Netlify account email.
- `DLD_R2_ACCOUNT_ID`: Cloudflare account ID.
- `DLD_R2_BUCKET`: `dld-investment-private`.
- `DLD_R2_ACCESS_KEY_ID` and `DLD_R2_SECRET_ACCESS_KEY`: new dedicated **Object Read Only** token limited to this bucket. Store as protected secrets, not in the public repo or browser.

Set production values only; permit trusted owner-controlled PR preview values only if Netlify supports an isolated context. Never expose R2 keys to untrusted pull requests. The old `DLD_DASHBOARD_URL` variable is unused by this build.

The DLD repository builds the mounted frontend under `/dubai/realEstate/txns/`; upload the new hashed assets and `web/netlify/index.html` (HTML last). The gateway maps `/data/` to the same snapshot used by the existing Worker. No compiled dashboard assets or transaction data are committed to the public website repository.

## Verification before merge

Run `node --test netlify/lib/dld-gateway.test.mjs`, `npm run build`, then verify the authenticated and unauthenticated cases on the deploy preview or controlled local harness. Confirm the published URL stays on www.vagoel.com and ordinary public pages remain unchanged. If missing runtime settings, the route fails closed.
