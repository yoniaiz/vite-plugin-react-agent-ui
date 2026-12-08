# 16: The last interaction fixes from the real apps, then rerun

Model: opus. Depends on: 15. Read with: `README.md`, `_launch-notes.md`.

## Goal

Phase 1 is interactions only (user, 2026-12-06), and the user wants to be the best at them. Fix the interaction problems 10b2 left open, then rerun the real apps' interaction tasks (x1, x2, x4) on the finished phase 1 code, so the numbers we quote match what ships.

## Read

- `reports/10b2.md` "Fixes needed" items 5, 6 and 7, and the P1 notes. Rendering items (1-4) are phase 2: ignore them.
- `benchmarks/real-apps/RESULTS.md` "Final results, 2026-12-06", and the `calls.jsonl` of P1 and A2 runs it points to.
- `reports/08a.md` (instrumentation rule: which hooks and components the live layer sees), `reports/14.md` (how `see_screen` ranks data), `reports/15.md` (what was unwired).
- The bridge files for finding (`finder.ts`, `text.ts`, `naming.ts`) and the code reader's route reading (`routes.ts`).

## Owned paths

- `packages/bridge/**`, `packages/live/**`, `packages/code-reader/**`, `packages/types/**`, `packages/vite-plugin/**` (only if the live layer's options need it)
- `benchmarks/real-apps/**` (reruns and results)

## Do

1. `see()` lists every control on screen, not only what is scrolled into view (P1 run 2 saw 5 of 16 checkboxes and took it for the whole list), with the same cap and count of what was left out as the rest of the answer.
2. Framework-held list data (P1): the live layer does not see react-admin's list records because no app component receives them as props. Record the return values of data hooks from packages (for example `useListContext`, `useGetList`, `useRecordContext`, or any `use*` from a package that returns arrays or records) when an app component calls them, by the same rule and caps as the app's own hooks. Test on a fixture and on Posters Galore (read-only, plugin line added and removed).
3. Small finding and acting fixes: names that differ only by case are not ambiguous when one is an exact-case match (A2's `payee` button vs `Payee` field); a number field compares as numbers (`49.90` equals `49.9`); row checkboxes named "Select all" in each row (Posters) get the row's name when the accessible name repeats on every row.
4. App map: a screen that appears in two router trees (Actual's desktop and mobile `<Routes>` both list `/schedules`) is one screen with both, so `go("Schedules")` is not ambiguous.
5. Browser tests for every item; all suites green.
6. Rerun x1, x2 (three runs each) and x4 (once) on all three apps with our tools, under the `bench` lock, `--headless`, on the workspace packages (nobody else edits them). Spending limit $3. Add a section "Phase 1 final, 2026-12-06" at the top of `benchmarks/real-apps/RESULTS.md`: per app our numbers beside the browser baseline, the summary, causes of every failure or extra call, total cost.

## Out of scope

- Rendering (phase 2). Optimizations from `research/optimization-ideas.md` (task 12). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/live test:browser
pnpm --filter @agent-ui/vite-plugin test
pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e && pnpm --filter cross-screen-benchmark e2e
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
```

## Done when

- Items 1-4 fixed and tested; the rerun recorded in "Phase 1 final"; clones clean.
- Report written per `_launch-notes.md`, last line `TASK 16 COMPLETE` or `TASK 16 BLOCKED: <reason>`.
