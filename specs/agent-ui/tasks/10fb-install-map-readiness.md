# 10f-b: Install fix, react-admin routes, and the agent-readiness report

Model: opus. Depends on: 10b1, 07. Read with: `README.md`, `_launch-notes.md`.

## Goal

Three things found on the real apps: the one plugin line must give a working bridge on Posters Galore (react-admin, MUI); the app map must read react-admin's `<Resource>` routes; and, agreed with the user, the plugin tells the developer where the app's accessibility gaps stop agents (and screen-reader users), with the exact fix, so apps are pushed toward accessibility instead of being papered over.

## Read

- `reports/10b1.md`: "Fixes needed" items 6 and 7, with the exact errors.
- `reports/03.md` (how the plugin injects the bridge, known install limits), `reports/05b.md`, `reports/06b.md`, `packages/vite-plugin/src/` (all).
- `reports/05a.md` and `packages/code-reader/src/routes.ts` (router reading).
- The react-admin source in `$PROOF_APPS/react-admin` (read-only): `<Admin>`, `<Resource>` and how it builds routes (grep, read only what you need).

## Owned paths

- `packages/vite-plugin/**`, `packages/code-reader/**`
- `apps/demo/e2e/agent-readiness*.spec.ts` (new). No other demo change.

## Do

1. Install: make the bridge load under `resolve.preserveSymlinks: true` and similar app settings. Either resolve the bridge's own imports by real path in the plugin, or ship the runtime pre-bundled as one ES module; choose the simpler that works, test with a fixture app using `preserveSymlinks: true`, and confirm on Posters Galore (start it with the plugin line the way `benchmarks/real-apps` does, then remove the line; `git status` clean after).
2. react-admin routes: read `<Admin>` with `<Resource name list edit create show>` as screens (`/name`, `/name/create`, `/name/:id`, `/name/:id/show`), including hash routing and custom routes (`<CustomRoutes>`). Fixture test plus a check that Posters Galore's map now has its screens.
3. Agent-readiness report. Reuse standard tools, do not write a new checker: evaluate `axe-core` (runtime, in the page) and `eslint-plugin-jsx-a11y` or similar (static, on JSX) and pick what fits; record why. Report controls with no accessible name, unlabelled form fields, clickable elements without a role, and icons that carry meaning but are hidden from the accessibility tree, each with the source location (from the code reader where possible) and the concrete fix (`aria-label="..."`, a `<label>`, a role). Show it in the dev console (once per screen, grouped, not noisy), as a short summary at the end of `vite build`, and as data the bridge can return as an agent-readiness answer later. Off with one option. No effect in production builds.
4. Tests: fixture with known gaps gives the expected report entries with locations; the demo's report (expected nearly clean) and a run on Actual and Posters Galore (read-only, plugin line added and removed) recorded in `research/agent-readiness.md` with counts and examples.

## Out of scope

- Bridge finding and acting changes (10f-a). Live layer (08b). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/vite-plugin test
pnpm --filter demo build && pnpm --filter demo e2e
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
```

## Done when

- Posters Galore gets a working bridge from the one line and a non-empty map; the readiness report works in dev and build; `research/agent-readiness.md` written; clones clean.
- Report written per `_launch-notes.md` (owned paths include `research/agent-readiness.md`), last line `TASK 10f-b COMPLETE` or `TASK 10f-b BLOCKED: <reason>`.
