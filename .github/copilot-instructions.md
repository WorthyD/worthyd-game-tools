<!-- GENERATED from AGENTS.md by tools/ai/sync-ai-rules.mjs — edit the source, then run `npm run ai:sync`. -->

# AGENTS.md

Guidance for AI coding agents (Claude Code, GitHub Copilot, and any tool that reads `AGENTS.md`).
This file, `docs/ai/` and `docs/decisions/` are the **single source of truth**. `CLAUDE.md` imports
this file, and `.github/copilot-instructions.md`, `.github/instructions/` and `.claude/rules/` are
generated from them — edit the sources, then run `npm run ai:sync`.

## Repository at a glance

`worthyd-game-tools` is an **Nx 24** monorepo of **Angular 22** apps for video-game tooling.

| Product | Apps | Libs | Import alias | Selector prefix |
|---|---|---|---|---|
| Destiny Clan Dashboard (DCD) | `destiny-clan-dashboard`, `destiny-clan-dashboard-demo` | `libs/dcd/**` | `@dcd/...` | `dcd-` |
| Cozy Almanacs (cozyalmanacs.com, stardew.cozyalmanacs.com) | `cozy-almanacs`, `stardew-cozy-almanacs` | `libs/cozy-almanacs/**` | `@cozy-almanacs/...` | `lib-` / `app-` |
| Steam Achievement Tracker | `steam-achievements-web`, `-mobile` (Capacitor), `-desktop` (Electron), `-api` (Express proxy) | `libs/steam-achievements/**` | `@steam-achievements/...` | `lib-` / `app-` |
| Shared | — | `libs/shared/**` | `@worthyd/shared/...` | `lib-` |

Each app has a matching `<app>-e2e` Cypress project. `libs/dcd-plugin` is a local Nx plugin with
the `dcd-lib-generator` generator. Game data lives in its game app as JSON assets fetched at runtime
(ADR 0011): the Stardew catalog is `apps/stardew-cozy-almanacs/src/assets/catalog/stardew/` (`config.json`
for labels, `items.json` for items, `bundles.json`), registered in `src/app/catalog/datasets.ts` and loaded
by `CatalogDatasetLoader` (`@cozy-almanacs/state`), which checks each file against the catalog schema. Edit
the data with the catalog editor at `/crafting-cart/config` and the bundle editor at `/bundles/config`, which
export the JSON files; there is no scraper. Item images are in `apps/stardew-cozy-almanacs/src/assets/images/`.
`cozy-almanacs` is the hub and ships no game data: only its development build swaps in the Stardew
`datasets.ts` and assets (`fileReplacements` and `assets` in its `project.json`, ADR 0010). `reference-json/` holds sample Destiny API responses.
Cozy Almanacs libs are split into `libs/cozy-almanacs/shared/*` (shell, state, models, item card:
`@cozy-almanacs/{shell,state,models,ui/item-card}`) and `libs/cozy-almanacs/crafting-cart/*` (the
Crafting Cart almanac at `/crafting-cart`: `@cozy-almanacs/crafting-cart/...`).

**Installed versions** (check `package.json` before relying on newer APIs): Angular 22.1,
Angular Material/CDK 22.1 (M3 theming), NgRx 22 (Store, Effects, Entity, SignalStore,
ComponentStore), Tailwind 4, Jest 30 + `jest-preset-angular` 17, Cypress 16, Storybook 10,
TypeScript 6.0, Node 24 LTS (`.nvmrc`), npm.

**Important realities of this codebase:**

- **All apps use zone.js** (`provideZoneChangeDetection`). Don't write code that only works zoneless,
  and don't migrate apps to zoneless unless asked (ADR 0002).
- **DCD is the older codebase**: many libs are NgModule-based (`*.module.ts`, `*-routes.module.ts`),
  routes lazy-load modules, and services often use constructor injection. Cozy Almanacs is newer and
  fully standalone (ADRs 0003, 0004).
- **TypeScript `strict` is not enabled** in `tsconfig.base.json`. Write strict-safe code anyway
  (no implicit `any`, handle `undefined`).
- **Steam Achievement Tracker**: all features live in `libs/steam-achievements/*` and are shared by the
  web, mobile and desktop apps (ADR 0012). The Steam API key exists only in `steam-achievements-api`
  (`STEAM_API_KEY` env var, `apps/steam-achievements-api/.env` locally); never put it in a client.
  The same goes for the optional IGDB (Twitch) credentials, `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET`.
- DCD needs `npm run config` (writes `apps/destiny-clan-dashboard/src/environments/secrets.ts`
  from the `API_KEY` env var) before it builds. Never commit that file or print its contents.

## Architecture decisions (binding)

Architecture decision records (ADRs) live in [docs/decisions/](../docs/decisions/README.md). They record
*what was decided and why*; the topic guides below say *how* to write code.

- **Accepted ADRs are binding.** Proposed ADRs are context only. Deprecated and superseded ADRs are
  history, so ignore them.
- **If a task conflicts with an accepted ADR, stop and say so.** Don't work around it, even if asked
  in passing. Offer to draft a superseding ADR instead (`npm run adr:new -- "Title"`).
- **New architectural choices need a proposed ADR in the same change**: a new state-management
  approach, runtime dependency, lib type or tag, test tooling, change detection or module system.
- **Never change the decision of an accepted ADR or set `status: accepted` yourself.** Only a human
  accepts an ADR. Supersede rather than rewrite.
- **If an ADR looks obsolete or wrong, flag it** rather than silently ignoring it or following it into
  a bad result.

When you edit files an ADR covers, its full decision is loaded automatically. Accepted ADRs:

<!-- adr-index:start — generated by `npm run ai:sync` from docs/decisions/, do not edit by hand -->
| ADR | Decision | Applies to |
|---|---|---|
| [0001](../docs/decisions/0001-record-architecture-decisions.md) | Record architectural decisions as MADR files in docs/decisions/; a new architectural choice ships with a proposed ADR. | everywhere |
| [0002](../docs/decisions/0002-keep-zone-js-change-detection.md) | All apps keep zone.js change detection; don't write zoneless-only code or migrate apps to zoneless unless asked. | `apps/**`, `libs/**/*.ts` |
| [0003](../docs/decisions/0003-migrate-angular-code-incrementally.md) | New Angular code is standalone with inject(); existing DCD NgModules and constructor injection are only migrated when asked. | `apps/destiny-clan-dashboard/**`, `apps/destiny-clan-dashboard-demo/**`, `libs/dcd/**` |
| [0004](../docs/decisions/0004-craft-cart-and-shared-are-standalone-only.md) | Craft Cart and libs/shared are standalone-only; don't add NgModules there. | `apps/cozy-almanacs/**`, `apps/stardew-cozy-almanacs/**`, `libs/cozy-almanacs/**`, `libs/shared/**` |
| [0005](../docs/decisions/0005-single-source-for-ai-agent-instructions.md) | Edit only AGENTS.md, docs/ai/ and docs/decisions/; the Copilot and Claude Code instruction files are generated by npm run ai:sync. | `AGENTS.md`, `CLAUDE.md`, `docs/ai/**`, `docs/decisions/**`, `.github/copilot-instructions.md`, `.github/instructions/**`, `.claude/rules/**`, `tools/ai/**` |
| [0006](../docs/decisions/0006-jest-for-unit-tests-cypress-for-e2e.md) | Unit tests use Jest and E2E/component tests use Cypress, run through Nx; don't add Vitest, Karma or Playwright unless asked. | `**/*.spec.ts`, `**/*.cy.ts`, `**/jest.config.*`, `**/cypress.config.*`, `apps/*-e2e/**` |
| [0007](../docs/decisions/0007-enforce-module-boundaries-with-type-tags.md) | Every lib has exactly one type:* tag, imports go only through tsconfig.base.json aliases, and module-boundary lint rules are never loosened to make an import pass. | `**/project.json`, `eslint.config.cjs`, `**/eslint.config.*`, `tsconfig.base.json` |
| [0008](../docs/decisions/0008-prefix-library-names-with-their-library-type.md) | A library's folder and Nx project name start with its type (feature-, ui-, data-access-, util-, models-), e.g. libs/craft-cart/feature-catalog; existing libs are renamed only when asked. | `libs/**/project.json`, `tsconfig.base.json`, `libs/dcd-plugin/**` |
<!-- adr-index:end -->

## Topic guides (read the relevant one before writing code in that area)

| Area | Guide | Auto-loaded for |
|---|---|---|
| Nx workspace, generators, tags | [docs/ai/nx-workspace.md](../docs/ai/nx-workspace.md) | always |
| Angular components, DI, signals, routing | [docs/ai/angular.md](../docs/ai/angular.md) | `*.ts`, `*.html` |
| Angular Material / CDK, theming | [docs/ai/angular-material.md](../docs/ai/angular-material.md) | `*.html`, `*.scss` |
| Tailwind CSS | [docs/ai/tailwind.md](../docs/ai/tailwind.md) | `*.html`, `*.css`, `*.scss`, tailwind/postcss config |
| NgRx Store, SignalStore | [docs/ai/ngrx.md](../docs/ai/ngrx.md) | state files (`*.actions.ts`, `*.facade.ts`, `*-store.ts`, …) |
| Jest unit tests | [docs/ai/jest.md](../docs/ai/jest.md) | `*.spec.ts`, jest config |
| Cypress E2E / component tests | [docs/ai/cypress.md](../docs/ai/cypress.md) | `*.cy.ts`, `cypress/`, `*-e2e/` |

These guides exist so you **don't need to fetch external docs** for routine work. Only go to the
web (or the Nx / Angular CLI MCP servers) for APIs the guides don't cover.

## Commands (always go through Nx)

```bash
npm start                                  # DCD dev server on :4321
npx nx serve cozy-almanacs                 # Cozy Almanacs dev server on :4322
npm run start:steam                        # Steam proxy API (:3333) + web app (:4323) together
npx nx serve steam-achievements-api        # Steam proxy API on :3333 (needs STEAM_API_KEY, see its .env.example)
npx nx serve steam-achievements-web        # Steam tracker web app on :4323, proxies /api to :3333
npx nx run steam-achievements-desktop:serve-electron   # Steam tracker desktop app (dev server :4325)
npx nx run steam-achievements-mobile:cap-sync          # build + copy into the Capacitor native projects
npx nx show projects
npx nx show project <name> --json          # real targets — many are inferred by plugins
npx nx test <project>                      # Jest
npx nx lint <project>
npx nx build <project>
npx nx e2e <app>-e2e                       # Cypress E2E
npx nx component-test <lib>                # Cypress component tests (some ui libs)
npx nx storybook <lib>                     # Storybook (some ui libs)
npx nx affected -t lint test build         # verify everything your change touched
```

Don't call `ng`, `jest` or `cypress` directly. The old `ng ...` scripts in `package.json`
(prefixed with underscores) are dead — ignore them.

## Golden rules

1. **Match the surrounding code.** Follow the conventions of the lib you're editing. Use modern
   patterns for *new* files, but don't refactor or migrate existing code (NgModule → standalone,
   Store → SignalStore, constructor → `inject()`) unless asked.
2. **Use generators** for new libs and components so tags, Jest config and lint are wired correctly.
3. **Respect module boundaries.** Import other libs only via their `tsconfig.base.json` alias,
   never relative paths or deep imports. Every lib needs a `type:*` tag (see the Nx guide).
4. **Tests ship with code.** New behavior needs a Jest spec; new user flows need a Cypress test.
5. **Formatting** follows `.prettierrc`: single quotes, 120-char lines, no trailing commas, 2 spaces.
6. **No secrets.** Don't read `.env*` or `secrets.ts`; never hard-code API keys.
7. **Follow accepted ADRs** (see [Architecture decisions](#architecture-decisions-binding)).

## Definition of done

- `npx nx affected -t lint test build` passes (add `e2e` when UI flows changed).
- No new `any`; no disabled lint rules without a comment explaining why.
- No accepted ADR is violated; a new architectural choice comes with a proposed ADR.
- A touched lib's `src/index.ts` exports only what consumers need.
- Summarize what changed and anything you couldn't verify.
