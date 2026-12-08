# Wave menus and keys (task 39), 2026-12-07

Lab: `apps/pattern-lab`, unchanged. Node 24.13.1. Before = the bridge and types sources as task 38 left them.

## Probes (`probe.mjs`, no model)

| | pass | pass after a look | partial | fail |
| --- | --- | --- | --- | --- |
| before (`probe-before/`) | 49 | 4 | 2 | 14 |
| after (`probe-after/`) | 53 | 4 | 2 | 10 |

Cases that moved, none down:

| Screen | Case | Before | After |
| --- | --- | --- | --- |
| menus-radix | submenu | pass after a look | pass |
| menus-radix | context-menu | fail | pass |
| menus-mui | hover-js | fail | pass |
| menus-mui | context-menu | fail | pass |
| command-palette | shortcut-only | fail | pass after a look |

`menus-radix / hover-display` (CSS `display: none` until `:hover`) still fails: no event matches `:hover`. Its failure now says why. The palette's after-a-look script in `cases.mjs` changed from `find("dark mode", { closed: true })` to `key("Meta+K")` then `press("Toggle dark mode")`.

## Tests on the lab and in the bridge, before and after

- `benchmarks/patterns/menus.test.mjs`: 0/9 before, 9/9 after (`menus-test-before.txt`, `menus-test-after.txt`).
- `packages/bridge/test/specs/menus.spec.ts` (plain ARIA fixture `test/app/menus.tsx`): 0/14 before, 14/14 after (`menus-spec-before.txt`, `menus-spec-after.txt`).

## Agent runs (`agent-run.mjs`, `claude-sonnet-5-5`)

| Screen | Run | Result | Calls | Cost |
| --- | --- | --- | --- | --- |
| menus-radix | `agent/` | 3 of 4 cases; Share reported unreachable, with the reason | 5 | $0.043 |
| menus-mui | `agent/` | wrong: `find` didn't point at rows yet, the screen has no controls until hover | 7 | $0.042 |
| command-palette | `agent/` | correct | 9 | $0.052 |
| lists-tanstack-virtual | `agent/` | correct | 3 | $0.030 |
| menus-mui | `agent-mui-after-find/` (find points at rows) | correct | 3 | $0.031 |
| menus-radix | `agent-final/` | 3 of 4 cases, as above; "notes.txt > More actions > Move to > Archive" now taken | 5 | $0.041 |
| command-palette | `agent-final/` | correct | 9 | $0.052 |

Task 34 for comparison: Radix submenu 12 calls, failed; palette failed. Task 38: TanStack Virtual 5 calls.

## bench:check, with `key` in the `run` description

| Run | Base UI | Ark UI | Demo | Actual A1 | Cost |
| --- | --- | --- | --- | --- | --- |
| task 38 | 2 | 2 | 3 | 6 | |
| `bench-check.txt`, first wording of the `key` line | 2 | 2 | 2 | 5 | $0.314 |
| `bench-check-final.txt`, final descriptions (shorter `key` and `find` lines, under the 5,310-character guard) | 2 | 2 | 3 | 5 | $0.368 |

All correct in both runs. The `key` line didn't add calls.

## Suites on the final code (`suites-final.txt`)

All green. Connect's WebMCP test "the tools register once the app sets an approver" failed once (it listed `see_app` too) and passed on two reruns (`connect-rerun.txt`); it passed in both earlier full runs of this task as well.

Total spent: $0.972 of the $1.50 limit.
