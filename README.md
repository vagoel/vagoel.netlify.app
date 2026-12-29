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

## Edit the content

All text lives in `src/data/`:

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
