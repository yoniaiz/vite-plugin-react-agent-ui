# 08a: Live data layer

Model: opus. Depends on: 06a. Read with: `README.md`, `_launch-notes.md`.

## Goal

Module 10 of the PRD as a standalone package, built ahead of the rest of issue 08: a build-time transform that instruments the app's own components (not the small primitives from packages), and a runtime that knows which are mounted, the data they currently hold (their props), and their callbacks, with no React internals. 08b wires this into the plugin, the bridge, `run` and rendered views; this task delivers the package, a Vite plugin hook other code can call, and proof on the demo.

## Read

- `issues/08-wire-rendered-ui-to-the-app-and-the-agent.md`: "Knowing the live app", "Seeing data", "Computing in the page", and these acceptance criteria: the 1,000-row total under 500 characters, secret and hidden marks for data, instrumentation on a production build and its measured cost, demo source unchanged. The rest is 08b's.
- `prd.md` lines 130-150 (module 10) and the "Nothing reads React internals" line in "Shape".
- `packages/code-reader/src/types.ts` lines 200-290 (`VocabularyComponent`: own vs imported, usage counts, prop shapes): use it to decide what counts as the app's own component vs a primitive.
- `apps/demo/README.md`, `apps/demo/src/data/hooks.ts`, `apps/demo/src/data/store.ts`, `apps/demo/src/screens/Invoices.tsx`, `apps/demo/src/screens/Transactions.tsx`.
- `reports/03.md` section on marks (grep `data-agent-secret`) and `packages/bridge/src/` file that implements marks, so the data layer honours the same marks.

## Owned paths

- `packages/live/**` (new package `@agent-ui/live`)

## Do

1. The rule for which components are instrumented, from facts: defined in the app (not imported from a package), plus a test such as "renders other components and takes data or callback props", excluding tiny presentational ones by usage and prop shape. Write the rule down in the report and in `decisions.md` under the `decisions` lock.
2. A Vite transform (exported as a plugin or a hook, for example `liveTransform(options)`), applied in dev and build, that wraps each chosen component so the runtime learns when it mounts and unmounts, its current props on each render, and its location in the DOM (a stable anchor that does not change the DOM structure or layout the app depends on). No React internals, no fiber walking, no `__REACT_DEVTOOLS_GLOBAL_HOOK__`.
3. Data hooks: also record the app's own data hooks (`use*` functions defined in the app that return data or actions) used by those components, so 08b can hand them to rendered views; actions that change things are recorded as consequential.
4. Runtime API, for example `live.mounted()`, `live.data(path or words)` returning shape plus a small sample (never whole arrays: counts, keys, first few items), `live.read(words)` for scripts that need the full value inside the page, `live.subscribe(...)`, `live.callbacks(component)`. Honour marks: values under a secret mark or from a secret field never appear in a sample or in anything returned; hidden regions contribute nothing.
5. Tests in a real browser on the demo with the transform applied through a test-only Vite config inside `packages/live/` that points at `apps/demo` (do not edit the demo): Invoices list data appears as shape plus sample; on Transactions a computation over all 1,000 rows (sum of amounts) done in the page returns one number with fewer than 500 characters returned; a secret value never appears; mount/unmount tracked across navigation; a production build of the demo with the transform works.
6. Measure the cost on a page with many components (Transactions at 1,000 rows, or a synthetic list of 2,000 instrumented items): render time and memory with and without the transform; state method and numbers.

## Out of scope

- Wiring into `@agent-ui/vite-plugin`, the bridge's tools, `run`, rendered views, events, switches (08b). Any change to `apps/demo`. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm exec vitest run packages/live
pnpm --filter @agent-ui/live test:browser
grep -rn "agent-ui\|data-agent" apps/demo/src || echo "demo source has no agent code"
```

## Done when

- The tests above pass (output pasted); the instrumentation rule and the cost numbers are in the report.
- Report written per `_launch-notes.md`, last line `TASK 08a COMPLETE` or `TASK 08a BLOCKED: <reason>`.
