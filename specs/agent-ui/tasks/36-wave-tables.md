# 36: Wave tables: headers as targets, sort, naming inside rows, grid cells, pagers

Model: opus. Depends on: 35. Read with: `README.md`, `_launch-notes.md`.

## Goal

Data tables are the most common advanced pattern and the most broken after selects (pattern lab, task 34): both table libraries fail 2-3 of 4 cases from the task's words. Fix the "Wave 1: tables and naming in rows" items of `research/pattern-matrix.md`, plus one old bug task 35 found on Actual. User go (2026-12-07): solve the waves in order.

## Read

- `research/pattern-matrix.md` (section 2 "Data tables", section 14's naming, "Wave 1"), `reports/34.md`, `reports/35.md` (Follow-ups: the Actual `expect("Notes field")` bug and the repeated-label naming), `benchmarks/patterns/` and `apps/pattern-lab/` table screens (MUI X DataGrid, TanStack Table with shadcn).
- `packages/bridge/src/reader.ts`, `finder.ts`, `revealer.ts`, `naming.ts`, `driver.ts`.

## Owned paths

- `packages/bridge/**`, `packages/types/**`, `benchmarks/patterns/**` (results), `research/pattern-matrix.md` (new column).

## Do

1. Column headers as targets that win over row text, with sort state read from `aria-sort` (and reported in `see_screen`); sorting a column by its header ("sort by Amount, descending") verified by `aria-sort`.
2. A repeated own label kept inside its row, so "TASK-8002 > Select row" and "A-102 > Rush" resolve to that row's control.
3. Previous/Next beside "Page x of y" recognised as a pager; paging before row-menu notes.
4. `gridcell` as a target with its editor (MUI X inline edit: double-click or Enter to edit, type, Enter to commit; verify the cell's value).
5. The Actual bug: after filling Notes in the new-transaction row, `expect("Notes field", value)` finds no "Notes field"; the other four columns resolve. Reproduce with the replay in `reports/35.md`, fix the cause, add a test on the Actual-like fixture.
6. Re-read `aria-checked` before "didn't take" where 35 didn't already cover it.
7. Every fix general (ARIA and behaviour), each with a failing-then-passing test on its lab screen or fixture.
8. Rerun the lab probes (free; record before/after per case); under the `bench` lock `pnpm bench:check` and one agent run on each table screen (spending limit $1.50). Add an "After wave tables" column to the matrix.
9. All suites green (as in 35; playground with `--bypass-lock` if port 5800 is the user's).

## Done when

- The table cases pass from the task's words; the Actual bug fixed; probes, `bench:check` and agent runs recorded; suites green.
- Report written per `_launch-notes.md`, last line `TASK 36 COMPLETE` or `TASK 36 BLOCKED: <reason>`.
