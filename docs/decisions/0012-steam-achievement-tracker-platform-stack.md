---
status: proposed
date: 2026-12-08
decision-makers: Daniel
summary: The Steam achievement tracker is one set of shared Angular libs (libs/steam-achievements) shipped as a web app, a Capacitor mobile app and an Electron desktop app, all calling an Express proxy that alone holds the Steam API key.
globs: ["apps/steam-achievements-*/**", "libs/steam-achievements/**"]
enforced-by: review
superseded-by:
---

# Build the Steam achievement tracker on one Angular core with Capacitor, Electron and an Express proxy

## Context and Problem Statement

The Steam achievement tracker (a rewrite of the old Windows / Windows Phone app) must run on the web,
on phones and on the desktop, sharing as much code as possible. The Steam Web API needs a secret key
and doesn't allow browser CORS calls, so clients can't call Steam directly.

## Considered Options

- Angular core + Capacitor (mobile) + Electron (desktop) + Express proxy
- Ionic Framework UI instead of Angular Material for mobile
- Tauri instead of Electron for desktop
- NestJS instead of Express for the proxy
- One Angular app wrapped by Capacitor and Electron, without per-platform apps

## Decision Outcome

Chosen option: "Angular core + Capacitor + Electron + Express proxy", because every client runs the
same Angular code and Material UI, Electron and Capacitor need only Node/npm tooling that Nx already
supports, and a small Express app is enough for a stateless proxy.

- All pages, routes, state and components live in `libs/steam-achievements/*`. Apps
  (`steam-achievements-web`, `-mobile`, `-desktop`) only add providers: API base URL, location
  strategy and platform wiring. Don't put features in an app.
- Every client talks to `steam-achievements-api` through `@steam-achievements/data-access`, never to
  Steam directly. The Steam API key is read from `STEAM_API_KEY` by the API only; never ship it to,
  or hard-code it in, a client or a lib other than `@steam-achievements/server/steam-web-api`.
- `@steam-achievements/models` is types only and shared by the API and the clients. The API returns
  these shapes, not raw Steam responses.
- `@steam-achievements/server/steam-web-api` is server-only (Node); don't import it from Angular code.
- Per-game achievement progress is crawled in the background by `GameProgressStore` (like DCD's
  updater services) and cached in IndexedDB through `idb-keyval`, one record per profile. After the
  first crawl, a game is only re-checked when Steam reports it was played since its last check.
- Game metadata from sources other than Steam (time to beat from IGDB, for now) is a second
  background job: `GameMetadataStore` fetches only games missing from its own IndexedDB cache, in
  throttled batches, from the API's `/games/metadata`. The API merges `GameMetadataSource`s
  (`@steam-achievements/server/game-metadata`, server-only); each source throttles its own API with
  `@worthyd/shared/utils/rate-limiter` (IGDB: `IGDB_REQUESTS_PER_SECOND`, default 4). IGDB's Twitch
  credentials (`IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`) live only in the API, like the Steam key.
- Mobile uses Capacitor with Angular Material, not Ionic components. Desktop uses Electron with
  `contextIsolation`, `sandbox` and no `nodeIntegration`; native features go through the preload bridge.
- Apps keep zone.js ([ADR 0002](0002-keep-zone-js-change-detection.md)) and libs follow
  [ADR 0008](0008-prefix-library-names-with-their-library-type.md) naming.

### Consequences

- Good: one UI and one state layer for three platforms; a fix lands everywhere.
- Good: the key never leaves the server; the proxy can add caching and rate limiting later.
- Bad: Electron apps are large (bundled Chromium) compared with Tauri.
- Bad: mobile and desktop need the proxy deployed at a public URL to work outside development.
- Bad: new runtime dependencies: `express`, `@capacitor/*`, `electron`, and `@nx/node` / `@nx/esbuild`.
- Bad: IGDB's API is free for non-commercial use only; commercial use needs an IGDB partnership.

### Confirmation

Code review. Module-boundary tags ([ADR 0007](0007-enforce-module-boundaries-with-type-tags.md))
keep apps thin and UI libs presentational.

## More Information

Revisit Tauri if bundle size matters for the desktop app, and Ionic if the mobile app needs native-feeling
navigation that Material can't provide. Packaging (electron-builder or Electron Forge) and app-store
builds aren't decided yet.
