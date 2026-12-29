# vagoel.com

[![Portfolio Netlify production deploy](https://api.netlify.com/api/v1/badges/740e2260-6163-4397-a237-4ed4097371a0/deploy-status)](https://app.netlify.com/sites/vagoel/deploys)

Interactive 3D resume — a scroll-driven 3D world built from a career timeline. Scroll (or swipe, or press the arrow keys) and an avatar runs through each level: roles, skill constellation, side quest, trophies and certifications.

Stack: Vite, TypeScript, Three.js. No UI framework. Netlify builds on Node.js 26 LTS; local development should use Node.js 26.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
npm run preview    # serve dist/
```

## Platform architecture

One private GitHub repository, three top-level sections, and independent npm workspaces.

| Route | Source | Delivery |
| --- | --- | --- |
| `/` | `apps/portfolio/` | Public Vite build, root `dist/` |
| `/analytics` | `apps/analytics/` | Owner-only Edge gateway and assets |
| `/tools` | `apps/tools/` | Owner-only application directory |

The established Dubai and Abu Dhabi transaction URLs remain unchanged and retain their independent delivery pipelines; Tools links directly to both. No reading-list route or data collector is deployed.

```text
apps/
  portfolio/    Public 3D/classic résumé, content and Vite config
  analytics/    Private analytics page, gateway and tests
  tools/        Private tools directory, gateway and tests
packages/
  auth/         Shared owner guard and private response headers
  ui/           Shared private workspace design tokens and primitives
netlify/
  edge-functions/    Platform route adapters
  lib/               Existing isolated real-estate gateways and tests
```

Run `npm test` for gateway/owner-boundary tests and `npm run build` to build the public portfolio. Netlify bundles private app modules through explicit Edge route adapters; private HTML, code, data and credentials must never enter the public `dist/` directory. Each new tool should have an isolated source folder and an explicitly allowlisted owner-only route, share the auth and design primitives, and add tests for unauthenticated access, unknown paths, writes, caching and mobile behavior. Keep mutable private data outside Git and the public build; use a dedicated appropriately scoped private storage service when necessary. No new service is provisioned by this refactor.

The single existing Netlify deploy still verifies and builds this small platform as an atomic release. Larger applications may use distinct Netlify package directories and path-aware builds when justified. Do not introduce additional projects or change DNS solely to add a tool.

## Edit the content

All portfolio text lives in `apps/portfolio/src/data/`:

- `profile.ts`: name, about copy, roles, skills, side quest, honors, certifications, links.
- `chapters.ts`: chapter order, which side the scenery sits on, path length/elevation and per-chapter colour palettes.

To add a link (GitHub, site), put it in `profile.links`. Contact details (email, phone) are intentionally not included.

## How it degrades

- No WebGL, `prefers-reduced-motion`, or `?view=classic`: a fast, accessible 2D resume (prerendered into `index.html` at build time).
- Graphics quality adapts at runtime (bloom and pixel ratio step down if the frame rate drops).

## URL parameters (for testing)

| Param | Effect |
| --- | --- |
| `?view=classic` / `?view=3d` | Force a mode |
| `?p=0.5` | Start at 50% of the journey |
| `?q=0\|1\|2` | Lock graphics quality |
| `?debug` | Expose `window.__resume` |

## Controls

Scroll or swipe to run. `←` `→` / `Space` jump between levels, `Home`/`End` go to the ends, the timeline at the bottom is clickable, and **Autopilot** tours every level hands-free. Hover (or tap) trophies, coins, skill nodes and level scenery for details.

## Owner-only portfolio analytics

The private dashboard is served at `https://www.vagoel.com/analytics`, without redirecting after the existing owner sign-in. Public résumé-only Cloudflare measurements, setup and verification are documented in [docs/portfolio-analytics.md](docs/portfolio-analytics.md). No DNS move, database or additional hosting service is required.
