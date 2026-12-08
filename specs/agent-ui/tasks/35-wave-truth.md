# 35: Wave "truth": answers that never mislead

Model: opus. Depends on: 34. Read with: `README.md`, `_launch-notes.md`.

## Goal

The pattern lab (task 34) found seven answers that mislead: a step reports success when nothing happened or the wrong thing happened, or reports failure when it worked. That breaks the project's core promise: a step fails unless its change took, and the answer is the check. Fix all seven, and add the end-of-call re-read that catches server reverts and late re-renders. User go: "ok lets start solving the things go" (2026-12-07).

## Read

- `research/pattern-matrix.md` ("The things to know first" item 1, the matrix rows for each case, "Wave 3"), `reports/34.md`, `benchmarks/patterns/` (probe cases and results), `apps/pattern-lab/` screens for each case.
- `packages/bridge/src/driver.ts`, `runner.ts`, `script.ts`, `finder.ts`, `revealer.ts`, and how a step verifies today.

## Owned paths

- `packages/bridge/**`, `packages/types/**`, `benchmarks/patterns/**` (results), `apps/pattern-lab/**` (only if a screen's check is wrong; say so).

## Do

1. The seven cases, each with a failing-then-passing test on its lab screen:
   - MUI X DataGrid: `press("Amount")` pressed "Select all rows" because the header row's text holds "Amount": a control's own name must win over row text, and a press on a header must hit the header, not a checkbox in its row.
   - Async comboboxes (Mantine, react-select): `fill` reports "filled" while no option was picked: wait for options that are due (loading state, `aria-busy`, a pending listbox), pick the match, and fail with the options shown if none matches.
   - Radix submenu item and MUI X tree branch: "pressed" with nothing happening: verify the effect (the menu item fired: menu closed and something changed; the branch's `aria-expanded` flipped), else fail with what is on screen.
   - react-hook-form wizard Next: "pressed" while validation blocked it: a press that changes nothing and leaves invalid fields (`aria-invalid`, error messages) fails with those errors as facts.
   - Server revert: "turned on", then the server undid it 400 ms later: an end-of-call re-read of every control the call touched, after the page settles, and any value that changed back is reported as not held.
   - Radix checkbox: "didn't take" though it turned on: re-read `aria-checked` (and `data-state`) after settling before deciding.
2. Every fix is general (by ARIA and behaviour), not by library name.
3. Rerun the lab's probes (free) and record before and after per case. Then under the `bench` lock: `pnpm bench:check` and one real agent run for each affected pattern (spending limit $1.50). Update `research/pattern-matrix.md` with an "After wave truth" column.
4. All suites green (typecheck, unit, bridge browser, playground e2e with `--bypass-lock` if the user's dev server holds port 5800, demo e2e, agent-benchmark e2e).

## Done when

- All seven cases answer truthfully, with tests; the end-of-call re-read is in; probes, `bench:check` and the agent runs recorded; suites green.
- Report written per `_launch-notes.md`, last line `TASK 35 COMPLETE` or `TASK 35 BLOCKED: <reason>`.
