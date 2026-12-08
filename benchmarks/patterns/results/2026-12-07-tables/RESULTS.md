# Wave tables (task 36), 2026-12-07

Before is the bridge as task 35 left it; after is task 36's.

## Probes (no model, 69 cases)

| | pass | pass after a look | partial | fail |
| --- | --- | --- | --- | --- |
| before (`probe-before/`) | 27 | 8 | 2 | 32 |
| after (`probe-after/`) | 33 | 5 | 2 | 29 |

Changed cases, all now passing from the task's words. No other case changed and there were no page errors.

| Screen | Case | Before | After |
| --- | --- | --- | --- |
| tables-mui-x | inline-edit | fail | pass |
| tables-mui-x | selection | pass after a look | pass |
| tables-mui-x | row-action | fail | pass |
| tables-tanstack | selection | pass after a look | pass |
| tables-tanstack | row-action | fail | pass |
| live-list | server-revert | pass after a look | pass (refused truthfully from the words) |

## Tests

- Lab screens, `benchmarks/patterns/tables.test.mjs`: 0/7 before (`tables-test-before.txt`), 7/7 after.
- Bridge, `packages/bridge/test/specs/tables.spec.ts` (5 tests) and the Actual-like Notes test in `real-apps.spec.ts`: 6 failed before (`bridge-spec-before.txt`); the whole suite passes after, 161/161.
- `truth.test.mjs` (task 35): 10/10 after.

## Actual, no model (`actual-replay.mjs`)

This is task 35's A1 call 3 script, run after `press("Add New")`. Before, step 10 `expect("Notes field", …)` failed with "nothing on the page is called" (`actual-replay-before.txt`). After, it reads `select "Notes": reads "proof-operate", as expected` and Add is pressed (`actual-replay-after.txt`).

## Agent runs (`agent/`, claude-sonnet-5-5, CLI 2.1.337, the whole screen in one message)

| Screen | Before (task 35) | After |
| --- | --- | --- |
| tables-mui-x | no, 10 calls (the inline edit wasn't done: "no control for editing an amount") | yes, 3 calls, $0.024 |
| tables-tanstack | yes, 11 calls | yes, 3 calls, $0.029 |

## bench:check

Pass: Base UI 2 calls, Ark UI 2, demo 3, Actual A1 4, all correct; $0.177 (`benchmarks/results/check-2026-12-07T09-40-07/`).

Spent in all: $0.230 of $1.50.
