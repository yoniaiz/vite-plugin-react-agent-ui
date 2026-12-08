# 34: Pattern lab: measure every advanced UI pattern

Model: opus. Depends on: 33 (research), and 32 before measuring. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user decided (2026-12-07) to solve advanced UI patterns: measure first, then fix in waves. Build a lab with one screen per pattern on the mainstream library for it, measure today's bridge on each with no-model probes and one real agent task, and produce the matrix that decides the fix waves. Design input: `research/ui-sdk-advanced-patterns.md` (UI SDK's mechanisms, our recommendation per pattern, the ranking, "no new hints").

## Read

- `research/ui-sdk-advanced-patterns.md` (all), `README.md` (root: tools, marks, notes), `apps/playground/` (layout to follow, read-only), `benchmarks/README.md` and `benchmarks/real-apps/run.mjs` (how real agent runs are started and scored).

## Owned paths

- `apps/pattern-lab/**` (new private package `pattern-lab`), `benchmarks/patterns/**` (new), `research/pattern-matrix.md` (new), `pnpm-lock.yaml` and `node_modules` under the `pnpm` lock.
- Not `packages/**` (task 32 is fixing the bridge now; later waves will too).

## Do

1. Lab app: Vite + React + React Router, `agentUI()` in its config, one screen per pattern in the research's ranking order, each with the pattern as the library's docs show it (no agent-specific code), a short task description and an automatic state check. Patterns and libraries (use the most common one for each; add a second where libraries differ a lot):
   1. selects and comboboxes: read-only, searchable, async (options fetched as you type), dependent (country then city), virtualized options (react-select or Mantine, MUI Autocomplete);
   2. data tables: pagination, sort, row selection, row actions, inline edit (MUI X DataGrid community, TanStack Table with shadcn);
   3. date and time pickers: typed, calendar-only, segmented, range (MUI X Date Pickers, React Aria DatePicker, Mantine Dates);
   4. virtualized list and table, infinite scroll, "load more" (TanStack Virtual, react-window, an IntersectionObserver feed);
   5. hover-only row actions, nested menus, context menu (Radix ContextMenu, MUI);
   6. sliders and range sliders; 7. drag and drop (dnd-kit) — measure only, task 31 fixes them;
   8. rich text and code editors (TipTap, Lexical, CodeMirror);
   9. modals, drawers, popovers, toasts with actions;
   10. multi-step wizard with validation errors (react-hook-form);
   11. tree view (MUI X TreeView or React Aria Tree);
   12. file upload; 13. command palette and shortcuts (cmdk);
   14. a real-time list that changes while acting; 15. a canvas chart with its data; 16. a color picker; 17. a same-origin and a cross-origin iframe; 18. a web component with shadow DOM.
2. No-model probes (`benchmarks/patterns/probe.mjs`): for each screen, the `run` script a capable agent would write from the task's words, run directly, recording pass or fail and the exact error. Free; run them all.
3. Real agent: one run per pattern with the Claude Code CLI (as the other harnesses do, session env unset), under the `bench` lock, spending limit $3. Before running the probes and agents, wait until task 32 is done: check that the README board row 32 says `done`, or ask the orchestrator with `hc send`. Build everything first; measure after.
4. `research/pattern-matrix.md`: one row per pattern and library: works / partial / fails, the cause (reader, driver, revealer, gate, map, live layer, model, or a hard limit of in-page input), the error, and the fix the research recommends, with an estimate (small, medium, large). Group the fixes into waves of related changes, most common and most broken first.

## Verify

```bash
cd <repo>
pnpm --filter pattern-lab typecheck && pnpm --filter pattern-lab build
node benchmarks/patterns/probe.mjs
test -f specs/agent-ui/research/pattern-matrix.md
```

## Done when

- Every pattern has a lab screen with a state check, a probe result and one agent run; the matrix and the waves are written.
- Report written per `_launch-notes.md`, last line `TASK 34 COMPLETE` or `TASK 34 BLOCKED: <reason>`.
