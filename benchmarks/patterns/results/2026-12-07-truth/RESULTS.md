# Wave truth (task 35), 2026-12-07

Before = the bridge as task 32 left it, rebuilt from task 35's edits and swapped in for these runs; its full probe matches task 34's exactly (24 / 4 / 3 / 38). After = the final task 35 code.

## Tests on the lab screens (`../../truth.test.mjs`, no model)

| | Before | After |
| --- | --- | --- |
| Lab tests (`truth-test-*.txt`) | 0 of 10 pass | 10 of 10 pass |
| Bridge spec `test/specs/truth.spec.ts` (`bridge-spec-*.txt`) | 1 of 8 pass (the 1 checks that a field cleared by the next press is *not* reported as undone; the 9th test was added later and fails on the old finder: `button "Ship": pressed`) | 9 of 9 pass |

## Probes (`probe-before/`, `probe-after/`)

Before: 24 pass, 4 after a look, 3 partial, 38 fail. After: 27 pass, 8 after a look, 2 partial, 32 fail, of 69. No case got worse.

| Case | Before | After | Answer after |
| --- | --- | --- | --- |
| selects-mantine / async | fail | pass | `filled "Grace Hopper" and picked the option "Grace Hopper"` (waited for the loader) |
| selects-react-select / async | fail | pass | same |
| tables-mui-x / sort | fail (pressed Select all rows) | pass | `column header "Amount": pressed; the column is now sorted ascending`, then `descending` |
| tables-tanstack / selection | fail ("didn't take" though it took) | pass after a look | `turned on`; the from-the-words form needs row naming (wave 1) |
| menus-radix / submenu | fail (pressed, nothing ran) | pass after a look | the item runs; the path form is wave 5 |
| tree / closed-branch | fail (pressed, stayed closed) | pass after a look | `pressed; it is now open`; the path form is wave 4 |
| live-list / server-revert | partial ("turned on") | pass after a look | `A change didn't hold: "A-102 Berlin" went back to off after step 1 set it to on` |
| wizard / complete | pass after a look | pass after a look | from the words, step 6 now fails with `"Date of birth" says "Use DD/MM/YYYY"` (was "pressed", then "nothing is called Submit") |

## Agent runs (`agent/`, `agent-final/`), Claude Code CLI, sonnet

One run per affected screen. Task 34's runs are in `../2026-12-07-agent/`.

| Screen | Task 34 | Task 35 | Affected case |
| --- | --- | --- | --- |
| tree | no, 17 calls | yes, 3 calls | opened |
| menus-radix | no, 12 calls | no, 7 calls | submenu now done; hover-only and context menu are wave 5 |
| wizard | yes, 8 calls | yes, 8 calls | |
| tables-tanstack | yes, 11 calls | yes, 11 calls | |
| live-list | "yes", 4 calls, agent believed Rush held | `agent/`: no, 8 calls: the agent wrote `press("A-102 Berlin")` and the bridge pressed that row's Acknowledge (found by row text), fixed in the finder; `agent-final/`: yes, 7 calls, agent told "didn't hold" and reported Rush not done | |
| tables-mui-x | not run | no, 10 calls: sort, selection, row action done; inline edit is wave 1 | sort done |
| selects-mantine | not run | yes, 2 calls | async done |
| selects-react-select | not run | no, 9 calls: stuck on the non-searchable Plan select (wave 2), never reached Assignee | not reached |

Spent: agent runs $0.445, `bench:check` $0.209 + $0.248, total $0.902 of $1.50.
