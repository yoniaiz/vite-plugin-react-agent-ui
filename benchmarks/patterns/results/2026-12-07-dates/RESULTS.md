# Wave dates (task 37), 2026-12-07

Before is the bridge as task 36 left it. After is task 37's.

## Step 0: shadcn-admin S1 and S2, before any change (`../../../real-apps/results/2026-12-07-37-shadcn-check/`)

| Task | Correct | Calls | Cost | Task 23's final run |
| --- | --- | --- | --- | --- |
| S1 | yes | 4 | $0.042 | 3/3, 4 calls |
| S2 | yes | 4 | $0.050 | 3/3, 4 calls |

Task 36's row naming didn't change either task.

## Probes (no model, 69 cases)

| | pass | pass after a look | partial | fail |
| --- | --- | --- | --- | --- |
| before (`probe-before/`) | 33 | 5 | 2 | 29 |
| after (`probe-after/`) | 44 | 4 | 2 | 19 |

These are the cases that changed. All of them now pass from the task's words. No other case changed, and there were no page errors.

| Screen | Case | Before | After |
| --- | --- | --- | --- |
| dates-mui | typed-segmented | fail | pass |
| dates-mui | calendar-only (MobileDatePicker) | fail | pass |
| dates-mui | time | fail | pass |
| dates-react-aria | segmented | fail | pass |
| dates-react-aria | range | fail | pass |
| dates-react-aria | time | pass after a look | pass |
| dates-mantine | calendar-only | fail | pass |
| dates-mantine | range | fail | pass |
| dates-mantine | time (`input type=time`) | fail | pass |
| selects-react-select | read-only (isSearchable=false) | fail | pass |
| editors | codemirror | fail | pass |

## Tests

- Lab screens, `benchmarks/patterns/dates.test.mjs` (16 tests): 0/16 before (`dates-test-before.txt`), 16/16 after (`dates-test-after.txt`). For the before run, the lab served task 36's runtime bundle in place of the new one.
- Bridge, `packages/bridge/test/specs/dates.spec.ts` (8 plain-ARIA tests): 0/8 before, on the old bridge source rebuilt from the edits (`bridge-spec-before.txt`). After: 8/8 (`bridge-spec-after.txt`), and the whole bridge suite passes, 169/169.

## Agent runs (claude-sonnet-5-5, CLI 2.1.337, the whole screen in one message)

| Screen | Before (task 34) | After (`agent/`, `agent-final/`) |
| --- | --- | --- |
| dates-mui | yes, 6 calls, typed segment by segment | yes, 2 calls, $0.030 |
| dates-react-aria | not run | yes, 2 calls, $0.029 |
| dates-mantine | not run | yes, 4 calls, $0.037. The agent wrote the range as "Vacation start" and "Vacation end", which didn't resolve then. After that form was added: yes, 2 calls, $0.017 (`agent-final/`, "Vacation > Start" and "Vacation > End") |
| selects-mantine | yes, 2 calls (task 35) | yes, 2 calls, $0.032 |
| selects-react-select | stuck on Plan, never reached Assignee (task 35) | yes, 2 calls, $0.032 |
| selects-mui | yes, 2 calls | yes, 3 calls, $0.035. `press("Save")` failed because the screen has no Save. |
| editors | yes (CodeMirror on the second call) | yes, 2 calls, $0.030 |

## bench:check (`benchmarks/results/`)

- After the first set of fixes (`check-2026-12-07T10-15-25`): passed. Base UI 2 calls, Ark UI 2, demo 2, Actual A1 4, all correct, $0.178.
- On the final code (`check-2026-12-07T10-29-08`): passed. Base UI 2 calls, Ark UI 2, demo 2, Actual A1 5, all correct, $0.181.

## Spend

$0.776 of the $1.50 limit: step 0 $0.175, two bench:checks $0.359, agent runs $0.242.
