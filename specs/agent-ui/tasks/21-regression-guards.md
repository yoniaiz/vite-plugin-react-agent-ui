# 21: Guards so regressions don't come back

Model: opus. Depends on: 20. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user asked that regressions we found are guarded so they don't repeat. Code bugs already have tests. Two kinds don't: answer sizes (14 cut `see_screen` from about 105k to under 8k characters, but nothing asserts it), and agent behaviour (18 found the call count on UI SDK's benchmark rose from 2 to 3-4 after a description change; only a run with a model shows that).

## Read

- `reports/14.md` (sizes before and after, how data and actions are capped), `reports/18.md`, `reports/20.md` (the final look-first choice and its numbers).
- `packages/bridge/src/tools.ts`, `screen.ts`; `packages/live/test/specs/live.spec.ts` (existing size checks).
- `benchmarks/agent/README.md`, `benchmarks/cross-screen/README.md`, `benchmarks/real-apps/README.md` (how runs are started and scored).

## Owned paths

- `packages/bridge/test/**`, `packages/live/test/**`, `benchmarks/**` (a new `check` script and its readme section), root `package.json` (one script).

## Do

1. Size budgets as browser tests: `see_screen` on a fixture page with many controls, large live data (thousands of rows, many hooks and actions) and many notes stays under 8,000 characters; `see_app` on a synthetic app map with 300 screens stays under its first-answer budget; the total length of the tool descriptions stays under a budget set from today's value plus 10%. Each test prints the measured size.
2. An agent regression check: one command, `pnpm bench:check`, that runs UI SDK's benchmark Base UI and Ark UI `run` rows once, the cross-screen task once, and A1 once on Actual, and fails if any run is incorrect or uses more calls than a threshold set from the final numbers in `reports/20.md` (for example the benchmark rows at most 3 calls). It prints the cost of the check. Document in `benchmarks/README.md` (create it) when to run it: after any change to tool descriptions or to what the bridge returns, and before a release.
3. Run `pnpm bench:check` once to show it passes today, under the `bench` lock. Spending limit $0.50.

## Out of scope

- Changes to the bridge itself. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/live test:browser
```

## Done when

- The size tests pass and print their sizes; `pnpm bench:check` exists, is documented, and passed once.
- Report written per `_launch-notes.md`, last line `TASK 21 COMPLETE` or `TASK 21 BLOCKED: <reason>`.
