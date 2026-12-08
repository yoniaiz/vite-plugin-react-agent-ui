# 28: A/B test: the app component behind each control in see_screen

Model: opus. Depends on: 26. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user wants this tested before release: today `see_screen` lists controls as `button "Delete"`, with component names only for screens (in `see_app`) and for data and actions. The live layer knows which app component rendered each element. Test whether showing it per control (`button "Delete" in InvoiceRow`) helps the agent, and keep it only if it clearly does.

## Read

- `research/optimization-ideas.md` (the last row), `reports/14.md` (how `see_screen` is built and capped), `reports/10f-r.md` (`live.propsAt`), `reports/21.md` and `packages/bridge/test/specs/sizes.spec.ts` (size budgets).
- `packages/bridge/src/screen.ts`, `packages/live/src/runtime.ts`.
- `benchmarks/agent/RESULTS.md` and `benchmarks/real-apps/RESULTS.md` "Phase 1 final run" (the numbers to compare with), `benchmarks/cross-screen/`.

## Owned paths

- `packages/bridge/**`, `packages/live/**`, `packages/types/**`, `benchmarks/**`.

## Do

1. Write the new tasks first, before any run, and say so with the date: two or three tasks on the demo app (a fixture screen is fine only if the demo has no such case; prefer the demo) where similar controls sit in different components, and where the task's words name the structure ("remove the second line item in the invoice editor", "delete the note in the activity panel, not the invoice"). Each with an automatic check of the app's state.
2. Build arm B: each control in `see_screen` (and in `find` results) carries the nearest app component that rendered it, from the live layer, only when it adds information (not repeated on every row of a list, not when it equals the screen's component). No React internals. Keep `see_screen` within its 8,000-character budget; state the size change on the demo and the three real apps' task screens.
3. Run arm A (today) and arm B, three runs each, Sonnet, `--headless`, under the `bench` lock: the new tasks; UI SDK's benchmark Base and Ark `run` rows; the cross-screen task; the six real-app operate and cross-screen tasks. Spending limit $4.
4. Decide: keep B only if the new tasks show fewer calls or fewer wrong-control errors beyond run-to-run noise and nothing else gets worse (correctness, calls, tokens within noise). Otherwise revert B completely and keep the numbers. Record both arms in `benchmarks/*/RESULTS.md` under "Component names A/B" and the decision in `decisions.md` under the `decisions` lock.
5. All suites green; upstream benchmark files unchanged; clones clean.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser && pnpm --filter @agent-ui/live test:browser
pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e && pnpm --filter cross-screen-benchmark e2e
```

## Done when

- New tasks fixed before running; both arms measured; decision recorded; suites green.
- Report written per `_launch-notes.md`, last line `TASK 28 COMPLETE` or `TASK 28 BLOCKED: <reason>`.
