# Wave unrendered (task 38), 2026-12-07

Before is the bridge and live layer as task 37 left them. After is task 38's. Both ran on the pattern lab with the feed's lab fix (below), so a before failure is the bridge's.

## Lab fix (`lab-fix.txt`, `lab-fix-wheel.mjs`)

The feed's IntersectionObserver sentinel was an empty div, 0 px high, that sat 0.26 px outside the scroller's clip at its maximum scroll. A person could not load past the first page either. A Playwright mouse wheel (60 turns of 400 px over the Posts scroller, 1440×900) loaded 20 posts before the fix and all 200 after. The fix gives the sentinel `minHeight: 1`, approved by the orchestrator (t34).

## Probes (no model, 69 cases)

| | pass | pass after a look | partial | fail |
| --- | --- | --- | --- | --- |
| before (`probe-before/`) | 44 | 4 | 2 | 19 |
| after (`probe-after/`) | 49 | 4 | 2 | 14 |

These are the cases that changed. No other case changed, and there were no page errors.

| Screen | Case | Before | After | After: the answer |
| --- | --- | --- | --- | --- |
| lists-tanstack-virtual | unrendered-row | fail | pass | `scrolled the list 123 screens down, pressed` (4.5 s) |
| lists-react-window | unrendered-row | fail | pass | `scrolled the list to row 2,345 of 3,000, pressed` (8.2 s) |
| lists-feed | infinite-scroll | fail | pass | `scrolled the list "Posts" 5 screens down, loading more 4 times, pressed` (2.6 s) |
| lists-feed | load-more | fail | pass | `pressed "Load more" 4 times, pressed` (2.8 s) |
| tree | closed-branch | pass after a look | pass | `opened tree item "Finance" > tree item "2026", pressed` (4.0 s) |
| canvas-chart | read-canvas-data | fail | pass after a look | `data("Revenue by month")` returns the `<Bar data>` prop |

The canvas case can't pass from the words in this probe: its first script only reads the data and returns it.

## Tests on the lab screens (`../../unrendered.test.mjs`)

`unrendered-test-before.txt`: pass 0, fail 10. `unrendered-test-after.txt`: pass 10, fail 0.

## Bridge spec (`packages/bridge/test/specs/unrendered.spec.ts`, plain ARIA)

`bridge-spec-before.txt` (the old sources swapped in for the run): 10 failed. After: 10 passed.

## Agent runs (`agent/`, Claude Code CLI, the real-apps harness, one run per screen)

| Screen | Correct | Calls | Cost | Task 34 |
| --- | --- | --- | --- | --- |
| lists-tanstack-virtual | yes | 5 | $0.050 | failed, 7 calls |
| lists-react-window | yes | 4 | $0.037 | not run |
| lists-feed (both cases) | yes | 4 | $0.039 | not run |
| tree | yes | 2 | $0.026 | failed, 17 calls (3 after wave truth) |
| canvas-chart | yes | 3 | $0.030 | failed |

Spent $0.183. Where calls went: on TanStack Virtual and the feed, the agent looked first with `find`, which sees only the rendered rows, so it got nothing back. It then read `data("contacts")` or the screen, and the press from the words worked. On react-window, the first call guessed a screen called "Invoices" with `go`.
