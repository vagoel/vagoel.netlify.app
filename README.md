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

One GitHub repository, three top-level sections, and independent npm workspaces. Private tool data remains outside Git.

| Route | Source | Delivery |
| --- | --- | --- |
| `/` | `apps/portfolio/` | Public Vite build, root `dist/` |
| `/analytics` | `apps/analytics/` | Owner-only Edge gateway and assets |
| `/tools` | `apps/tools/` | Searchable public/private catalog, private results only for the owner |
| `/tools/notes` | `apps/notes/` | Owner-only Markdown notes |
| `/tools/tech-stack` | `apps/tech-stack/` | Owner-only registry and project blueprints |
| `/tools/linkedin-learning` | `apps/linkedin-learning/` | Owner-only learning library, manual CRUD and portable import |

The established Dubai and Abu Dhabi transaction URLs remain unchanged and retain their independent delivery pipelines; After owner sign-in, Tools links directly to both. The learning library accepts owner-supplied content only; it does not connect to LinkedIn or run a data collector.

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

Run `npm test` for gateway/owner-boundary tests and `npm run build` to build the public portfolio. Netlify bundles private app modules through explicit Edge route adapters; private HTML, code, data and credentials must never enter the public `dist/` directory. Each new tool should have an isolated source folder and an explicit visibility classification in the server-only `apps/tools/registry.mjs`. Only public entries are sent to anonymous visitors; owner-only entries and keywords are server-filtered before HTML is generated. Each private tool must independently enforce owner-only access on its own route and data endpoint. Share auth and design primitives; add tests for unauthenticated access, unknown paths, writes, caching and mobile behavior. Public tools may have public routes, but the catalog itself does not grant access to any app. Keep mutable private data outside Git and the public build; use a dedicated appropriately scoped private storage service when necessary. No new service is provisioned by this refactor.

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

### My Notes (private)

The owner-only Notes tool uses a portable Markdown/JSON model and replaceable storage adapter. See [My Notes architecture and deployment guide](apps/notes/README.md). Local tests use synthetic fixtures; production storage must be configured separately.

### Tech Stack Builder (private)

See [Tech Stack Builder architecture and deployment guide](apps/tech-stack/README.md) for the portable registry, reusable project blueprints, Markdown/JSON exports and storage setup.


### LinkedIn Learning (private)

See [LinkedIn Learning architecture and deployment guide](apps/linkedin-learning/README.md) for its independently versioned record storage, manual CRUD, source-aware JSON imports, review status, local fuzzy search and portable exports. No personal posts or credentials belong in Git. Production storage requires a separate owner-approved D1 configuration.

## Private tool UI standard

All portfolio tools use `packages/ui/private-shell.mjs` for the shared light/dark palette, typography, spacing and transparent secondary buttons. Render `PRIVATE_THEME_BUTTON` and include `PRIVATE_CSS` and `PRIVATE_THEME_JS` exactly once; do not create app-specific theme toggles or storage keys. The shared motion runtime owns the 600 ms circular reveal, sun/moon choreography, rapid-toggle and reduced-motion fallback; preferences persist across portfolio tools. Use the shared private lock indicator where required and `private-cards.mjs` for interactive card surfaces. Use `unified-search.mjs` and `search-facets.mjs` for search-heavy libraries. The theme contract test checks every app page module so new tools must follow this convention. Validate responsive layouts, keyboard focus and both themes in the isolated browser harness before opening a PR.

Native single-selects inherit the shared theme-aware 16px chevron, logical 36px end padding and 12px inset; use background-color rather than background shorthand for control surfaces, and preserve the forced-colors native fallback. Run scripts/test-private-controls.cjs in the isolated browser harness to check labels, focus, hover, RTL and both themes.

Keyboard focus should use the shared surface tint (whole card for card-body focus, separate action tint for icon buttons, underline for text links), not an outline or a second border. Preserve visible keyboard feedback and forced-colors support, test both themes and ensure mouse focus/hover does not shift geometry.
