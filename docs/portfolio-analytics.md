# Private portfolio analytics

**Canonical route:** https://www.vagoel.com/analytics

This is an owner-only, same-origin Netlify Edge route. It does not change DNS, redirect to a separate dashboard, or alter the Dubai/Abu Dhabi research gateways. Netlify's existing owner sign-in applies to the HTML, CSS, JavaScript and JSON API. Other hosts, unrelated paths, arbitrary query parameters and write methods are rejected. Responses are private/no-store with a restrictive CSP. No dashboard assets or credentials are included in the public Vite build.

## Public tracking

- Cloudflare Web Analytics was configured for the public hostname using manual setup. The public beacon identifier in `src/portfolio-analytics.ts` is designed to be visible in ordinary browser HTML. It is **not** an API credential or the separate GraphQL site tag.
- The asynchronous loader runs only on the canonical public résumé (`/` and `/index.html`) and only with recognized public view settings. It does not run on analytics, research tool or arbitrary query/fragment URLs. Cloudflare's documented `spa:false` setting disables soft-navigation measurement. Existing public navigation to a different document remains unchanged.
- The public portfolio CSP permits only the official Cloudflare beacon script origin and its reporting origin in addition to the existing same-origin assets. The private analytics CSP does not permit either.
- The public privacy notice describes measurement and exclusions. Source: [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/), [manual SPA opt-out](https://developers.cloudflare.com/web-analytics/get-started/web-analytics-spa/) and [data collection](https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/).

## Owner-only report setup

The report reads Cloudflare's account-level RUM GraphQL dataset; it does not require a Cloudflare DNS zone or proxy. Create an API token restricted to the existing account with **Account Analytics: Read** only. Do not use a global API key, a token with write permissions or the public beacon token. Set these server-side environment variables in the production Netlify project, available to Edge Functions (not `VITE_...` variables):

| Variable | Purpose |
| --- | --- |
| `DLD_OWNER_EMAIL` | Existing owner identity already shared by private research routes; do not change it. |
| `CLOUDFLARE_ANALYTICS_ACCOUNT_ID` | Cloudflare account ID, 32 hex characters. |
| `CLOUDFLARE_ANALYTICS_SITE_TAG` | Web Analytics site's separate GraphQL site tag, 32 hex characters. |
| `CLOUDFLARE_ANALYTICS_API_TOKEN` | Restricted read-only token, secret; never commit, expose in browser code, or send in a URL. |

After owner token creation/authorization, verify the exact RUM GraphQL schema and dataset access using the restricted token, then deploy with these production runtime variables. A missing configuration returns 503 and the authenticated dashboard says "Analytics is not configured yet." A provider/schema error returns a generic unavailable state without leaking upstream details. **No sample numbers are used in production.** The configured Cloudflare site has no tracked history until the public beacon is deployed and actual visits occur.

The server uses fixed queries scoped to the configured siteTag, www.vagoel.com and the two public résumé paths. Presets are 24 hours, 7 days or 30 days in UTC. Requests are capped and time-limited; no automatic polling or raw visitor logs. Optional Core Web Vitals shows the share and sample support of observations Cloudflare rated Good; unavailable samples or unsupported query fields remain explicitly unavailable. Visit and page-view definitions follow [Cloudflare Web Analytics metrics](https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/); counts are not unique people and are subject to sampling or blockers. [Core Web Vitals methodology](https://developers.cloudflare.com/web-analytics/data-metrics/core-web-vitals/).

## Verification

`node --test netlify/lib/*.test.mjs` checks the closed gateway, identity boundary, host/path and method allowlist, no-store, token isolation, scoped GraphQL construction, valid and malformed mock responses, missing configuration and no-data behavior. The existing Netlify build runs these and the portfolio typecheck/build.

For the actual local production-built UI and public 3D/classic pages, install Playwright locally and run:

```sh
npm run build
npm install --no-save --package-lock=false playwright@1.66.1
npx playwright install chromium firefox webkit
ANALYTICS_BROWSER=chromium node scripts/test-portfolio-analytics.cjs
ANALYTICS_BROWSER=firefox node scripts/test-portfolio-analytics.cjs
ANALYTICS_BROWSER=webkit node scripts/test-portfolio-analytics.cjs
```

The test intercepts all network requests in the browser and serves a local fixture through the real gateway, using an explicitly simulated owner identity only in the test harness. It never records actual traffic or accesses credentials. Optional `ANALYTICS_SCREENSHOTS=1` saves local screenshots under ignored `.scratch`. No live schema/token validation or production deployment is implied by these fixture tests.
