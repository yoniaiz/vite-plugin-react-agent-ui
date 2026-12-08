# 39: Wave menus and keys

Model: opus. Depends on: 38. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user decided not to release with known failures (2026-12-07). This wave: hover-only controls, nested and context menus, keyboard shortcuts and command palettes ("Wave 5" of `research/pattern-matrix.md`; lab: menus 2 of 6, command palette 0 of 1), plus `find()` scrolling lists (38's follow-up).

## Read

- `research/pattern-matrix.md` (sections 5, 13, "Wave 5"), `research/ui-sdk-advanced-patterns.md` sections 12-13, `reports/35.md` (Radix submenu truth fix), `reports/38.md` (scroll-and-look, follow-up: `find()` doesn't scroll lists), the lab's menu and palette screens.
- `packages/bridge/src/driver.ts`, `revealer.ts`, `finder.ts`, `script.ts`, `tools.ts`.

## Owned paths

- `packages/bridge/**`, `packages/types/**`, `benchmarks/patterns/**` (results), `research/pattern-matrix.md` (new column).

## Do

1. Menu paths level by level ("Row > Move to > Archive"): open each level (click or hover as the menu expects), verify each opens, and verify the final item fired.
2. Right click: "Row > Item" where the row has no visible trigger opens its context menu (`contextmenu` event sequence like a person) and picks the item.
3. Hover: hover a row before reading or acting inside it, so hover-only controls (opacity or display toggled on hover) appear; CSS-only `:hover` that no event can trigger goes to the readiness report as a gap.
4. `key(combo)` in `run` (for example `key("Meta+K")`, `key("Escape")`), and `<kbd>` hints and `aria-keyshortcuts` reported as facts in `see_screen`. Add `key` to the `run` description as a fact (what it does), no strategy rule; measure with `bench:check` whether the longer description changes calls.
5. `find()` scrolls lists the way steps do (38's scroll-and-look), bounded, saying how far it searched.
6. Each general and tested on its lab screen (failing-then-passing). Lab probes before/after; `pnpm bench:check` and one agent run per affected screen under the `bench` lock (spending limit $1.50). "After wave menus" column.
7. Verify with every suite, not a subset: typecheck, unit, and the browser suites of bridge, live, box, render, vite-plugin, connect, playground (`--bypass-lock` if the user's dev server holds 5800), demo e2e, agent-benchmark e2e, cross-screen e2e.

## Done when

- Menu, context-menu, hover and palette cases pass from the task's words; `find()` scrolls; every suite green; probes, `bench:check` and agent runs recorded.
- Report written per `_launch-notes.md`, last line `TASK 39 COMPLETE` or `TASK 39 BLOCKED: <reason>`.
