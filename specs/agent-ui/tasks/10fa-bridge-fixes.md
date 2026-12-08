# 10f-a: Bridge fixes from the real apps

Model: opus. Depends on: 10b1, 07. Read with: `README.md`, `_launch-notes.md`.

## Goal

Fix the bridge problems that made Actual Budget fail (0/3 on operate and cross-screen, where browser tools got 3/3) and slowed shadcn-admin, so the fixed real-app tasks can pass. The user's priority is app interactions. Principle agreed with the user: the bridge stands on accessibility; where a control has no accessible name it may infer one from cheap, safe sources and must say the name was inferred. An app made only of unlabelled divs is not rescued; 10f-b reports those gaps to the developer.

## Read

- `reports/10b1.md`: "Fixes needed" items 1 to 5 (each with the failing call and error), and the follow-ups. These are your problem statements.
- `benchmarks/real-apps/results/2026-12-05-agent-*/` `calls.jsonl` of the Actual and shadcn runs: the exact calls that failed.
- `reports/02.md`, `reports/04b.md`, `reports/05b.md` and the bridge files they name: `reader.ts`, `finder.ts`, `revealer.ts`, `driver.ts`, `runner.ts`, `script.ts`, `tools.ts`.
- `research/real-apps.md` (task set, fixed; do not change it).

## Owned paths

- `packages/bridge/**`, `packages/types/**`

## Do

1. Unnamed controls get a unique target: infer a name from visible text around the control, in this order: the table or grid column header for a cell, the placeholder, the nearest preceding text or heading in the same row or group; otherwise an ordinal (`field 2`). Every inferred name is marked in answers (for example `name: "Payee", nameFrom: "column header"`). A kind word (`field`) matches only unnamed controls.
2. Hints never suggest a target that does not resolve uniquely: check the suggestion before giving it, or give the candidates instead.
3. An exact accessible-name match wins over a longer name that contains it.
4. Step functions accept a `find` result object as the target, not only a string.
5. Cells that become inputs only when focused or pressed (Actual's new-transaction row): when the only control with the name cannot take the action and an editable cell sits under that column in the row, focus or press the cell and look again.
6. Comboboxes and autocompletes: `fill` on a combobox with a list picks the option that matches the text, or fails saying no option matched and listing the closest.
7. Pagination: a table's pager is a closed place to search, as tabs and sections are, within the same bounded reach.
8. Tests for each item in a real browser: add fixture screens under `packages/bridge/test/` that reproduce each case (an Actual-like grid with unnamed cells and an autocomplete, a paginated table, the exact-vs-partial case). Keep every existing bridge test green, and re-run the benchmark rows' browser e2e (`pnpm --filter agent-benchmark e2e`) to show no regression. No model runs in this task.

## Out of scope

- The plugin, the code reader, the readiness report (10f-b). Naming from component props through the live layer (after 08b). Real-app reruns (10f-r). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter agent-benchmark e2e
pnpm --filter demo e2e
```

## Done when

- Each item has a passing browser test; all existing suites pass.
- Report written per `_launch-notes.md`, last line `TASK 10f-a COMPLETE` or `TASK 10f-a BLOCKED: <reason>`.
