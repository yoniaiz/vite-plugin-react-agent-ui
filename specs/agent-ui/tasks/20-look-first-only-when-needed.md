# 20: "Look first" only when it is needed

Model: opus. Depends on: 19, 18. Read with: `README.md`, `_launch-notes.md`.

## Goal

Task 18 found a regression in the headline number: task 13's sentence in the `run` description ("call `see_screen` once first on a screen you have not seen when the task's words don't make the steps obvious") makes the agent look first on every task, so UI SDK's benchmark task now takes 3-4 calls instead of 2. The same rule is what fixed Actual's add-transaction task (A1, 1/3 to 3/3). Find the wording or behaviour that gets both: the benchmark back to about 2 calls, and A1 still 3/3.

User direction (2026-12-06, sent to the running agent): "we must not add to specific rules TBH the agent should be flexible and work easliy with out tools without too much guidens and missleading on edgecases". Prefer removing rules to adding them; descriptions state what tools do, return and can't do, not strategy. Also trim strategy and edge-case sentences from the `run`, `see_screen`, `find` and `see_app` descriptions and measure the result.

## Read

- `reports/18.md` (the paraphrase results and why each run took its calls), `reports/13.md` and `research/flow-knowledge.md` (arm A: the bug fix, look first, context on failed steps; which part did the work on A1).
- `packages/bridge/src/tools.ts` (the `run` description) and the failed-step context code 13 added.
- `benchmarks/agent/RESULTS.md` (original 2-call rows) and `benchmarks/real-apps/RESULTS.md` (latest A1 rows).

## Owned paths

- `packages/bridge/**`, `packages/types/**`, `benchmarks/**` (results).

## Do

1. Hypotheses to test, smallest first: (a) remove the look-first sentence entirely and rely on the failed-step context 13 added (a failed step already shows what is on screen, so the next call is informed); (b) look first only when the task names something the app map cannot find on the current screen or the agent has no plan; (c) put a compact screen summary into the answer of the first `run` on a new screen, so a look costs no extra call. Choose by evidence; you may add a better idea.
2. For each arm: UI SDK benchmark Base UI and Ark UI `run` rows (three runs each, original wording) and the real apps' A1 (three runs); for the chosen arm also the paraphrase terse wording and A2, S1, P1, P2 once each to check nothing got worse. Under the `bench` lock, `--headless`. Spending limit $4.
3. Keep the arm that gets the benchmark to median 2-3 calls while A1 stays 3/3. Revert the others completely. Record every arm's numbers in `benchmarks/agent/RESULTS.md` and `benchmarks/real-apps/RESULTS.md` under "After task 20", and the choice in `decisions.md` under the `decisions` lock.
4. All suites green; upstream benchmark files unchanged; clones clean.

## Out of scope

- Other changes. List ideas under `## Found outside scope`; real bugs you reproduce go there too, clearly marked as bugs.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter agent-benchmark e2e && pnpm --filter demo e2e
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
```

## Done when

- One arm kept with numbers for both goals; others reverted; suites green.
- Report written per `_launch-notes.md`, last line `TASK 20 COMPLETE` or `TASK 20 BLOCKED: <reason>`.
