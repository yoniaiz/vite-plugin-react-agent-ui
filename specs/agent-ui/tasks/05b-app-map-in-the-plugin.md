# 05b: App map in the plugin, "see the app", navigation, cross-screen task

Model: opus. Depends on: 04b, 05a, 05d. Read with: `README.md`, `_launch-notes.md`.

## Goal

The rest of issue `issues/05-app-map-and-navigation.md`: the plugin runs the code reader from 05a, keeps it alive in the dev server, ships the map in production builds, and the bridge gets "see the app" (list, search, one screen in detail), navigation inside `run` through the app's own router, and hints naming the screen that holds a missing name. Then the cross-screen benchmark on the demo app, our tools against browser tools.

## Read

- `issues/05-app-map-and-navigation.md`: the spec and acceptance criteria; they are your done criteria (05a already met the fixture-test one).
- `reports/05a.md` (API, `AppMap` type, review fixes), `reports/04b.md`, `reports/03.md` (where the plugin injects the bridge, how options reach the runtime).
- `packages/vite-plugin/src/` (all), `packages/bridge/src/index.ts`, `tools.ts` and the `run` files 04b names.
- `apps/demo/README.md`.
- `benchmarks/agent/harness/bench.mjs`, `browser.mjs`, `task.mjs`, `tool.mjs`: reuse them by import for the new benchmark where they fit; do not edit them.

## Owned paths

- `packages/vite-plugin/**`, `packages/bridge/**`, `packages/types/**`
- `packages/code-reader/**` only for small fixes the integration needs (list them)
- `benchmarks/cross-screen/**` (new package `cross-screen-benchmark`)
- `apps/demo/vite.config.ts`: add the one plugin line, nothing else in `apps/demo/`.

## Do

1. Plugin: create the code reader once at `configResolved`/`buildStart`, call `update` on file changes in dev (watcher / `handleHotUpdate`), and expose the map to the bridge through a virtual module; in dev push updates to the page without a reload (HMR custom event); in a production build embed the map. Keep the reader one pass so 06b can add the vocabulary from the same reader.
2. "See the app" tool: a small first answer (the screens, one line each, and the note that it is a map read from code and may miss labels from translations or data), search by words returning screens and sections that hold a match with how to get there, and detail for one screen. Description written for this project: when something is not on this screen, read the app map instead of exploring.
3. Navigation from `run` (and as a step kind) through the app's own router so its guards and loaders run, with no app code. Find a way that works for React Router (data router and `BrowserRouter`) and TanStack Router; for example, history API plus the event each router listens to, or a build-time transform that captures the router instance the app creates. Choose, test both routers (a fixture app per router is fine under `packages/vite-plugin/fixtures/` or `packages/bridge/fixtures/`), and record the choice and why in `decisions.md` under the `decisions` lock. Parameter routes: navigate with filled params.
4. Hints: a step whose target is nowhere on the current screen fails with a message naming the screens (and sections) that hold it, from the map.
5. Dev server: editing a demo screen updates the map without a restart (test it). Production build of the demo answers "see the app" correctly (test against `vite preview`).
6. Cross-screen benchmark `benchmarks/cross-screen`: a task on the demo app that starts on one screen and must change something on a screen the agent has not visited (for example, starting on the Dashboard: in Slack notifications turn on Weekly digest and turn off Deploy failures, and in the invoice INV-1009 set the note to "Called customer"). Write it before running, with an automatic check of the app's resulting state, read by the harness without reload. Rows: browser tools (the upstream browser tools) and our tools. Three runs each under the `bench` lock; spending limit $3. Results doc `benchmarks/cross-screen/RESULTS.md` with date, model id, CLI version; our row target: correct 3/3, two or fewer tool calls, no exploring.
7. Readme section (in `packages/vite-plugin/README.md`, create it) on installing the plugin and what the map cannot see: labels from translation files or from data.

## Out of scope

- The vocabulary and "see the design" (06a/06b), rendering (07). Any other change to `apps/demo`. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/vite-plugin test
pnpm --filter demo build && pnpm --filter demo e2e
grep -rn "agent-ui\|data-agent" apps/demo/src || echo "demo source has no agent code"
```

## Done when

- Every acceptance criterion of issue 05 is met, and the report says how each was checked.
- Report written per `_launch-notes.md`, last line `TASK 05b COMPLETE` or `TASK 05b BLOCKED: <reason>`.
- If context passes about 60%, write `handoffs/05b.md` and stop with `TASK 05b BLOCKED: handoff written`.
