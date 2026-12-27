# Dubai analytics entry URL

The Netlify build reads DLD_DASHBOARD_URL, the private Cloudflare Worker origin (example: https://dld-investment-intelligence.<workers-subdomain>.workers.dev/). Set it as a Netlify build environment variable only after the Worker is live and authenticated. The build creates two static redirect rules for /dubai/realEstate/txns with or without the trailing slash. This is a temporary 302 to the private app; the URL in the address bar changes to the Cloudflare Worker. All dashboard and data resources use its same authenticated origin.

No DLD data, keys, or dashboard bundle are committed to the public resume repository. The site is otherwise unchanged; if the environment variable is absent no new route is generated. No Netlify function is necessary. Run `node --test scripts/configure-dld-redirect.test.mjs` and verify the generated dist/_redirects during a deploy preview. Do not publish until signed-out and signed-in Worker checks pass.
