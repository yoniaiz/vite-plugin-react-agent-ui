# 38: Wave unrendered: virtualized lists, infinite scroll, load more, trees, module-level data

Model: opus. Depends on: 37. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user decided (2026-12-07) not to release with known failures: fix every remaining wave first. This wave: anything not in the DOM is invisible today (pattern lab 0 of 4 on virtualized lists and infinite scroll). Fix "Wave 4" of `research/pattern-matrix.md`.

## Read

- `research/pattern-matrix.md` (section 4, section 11 trees, section 15 data, "Wave 4"), `research/ui-sdk-advanced-patterns.md` sections 1, 2, 16 (UI SDK's mechanism and our recommendation: scroll-and-look with a bound, typeahead before scrolling, `aria-setsize`/`aria-rowcount` as facts, `data()` for reads), `reports/32.md` (scrolling a long list, typeahead not built), `reports/36.md`, `reports/37.md`, the lab's screens for these patterns.
- `packages/bridge/src/revealer.ts`, `reader.ts`, `screen.ts`, `driver.ts`, `packages/live/src/runtime.ts`, `transform.ts`.

## Owned paths

- `packages/bridge/**`, `packages/live/**`, `packages/types/**`, `benchmarks/patterns/**` (results), `research/pattern-matrix.md` (new column).

## Do

1. Scroll-and-look: when a target isn't rendered and a scroll container can scroll (or ARIA says there are more), scroll it in steps and look again, bounded like paging, and return to where it was if not found; say how far it searched.
2. `see_screen` and `find` report "rows x-y of n" / "options x-y of n" from `aria-setsize`, `aria-posinset`, `aria-rowcount`, `aria-rowindex` when the list is larger than what is rendered.
3. Typeahead in listboxes before scrolling (32's follow-up).
4. "Load more" buttons and feed sentinels (IntersectionObserver) as pager steps; settle while a pressed button is loading (`aria-busy`, disabled while loading).
5. Trees: click the item's content row, verify `aria-expanded`, treat closed branches as closed places to search.
6. Live layer: read module-level arrays and data props passed to library components (the lab found no data on 4 screens), still no React internals.
7. Each general and tested on its lab screen (failing-then-passing). Lab probes before/after; `pnpm bench:check` and one agent run per affected screen under the `bench` lock (spending limit $1.50). "After wave unrendered" column.
8. All suites green (as in 35-37). `see_screen` stays within its 8,000-character size test.

## Done when

- The virtualized, infinite-scroll, load-more and tree cases pass from the task's words; probes, `bench:check` and agent runs recorded; suites green.
- Report written per `_launch-notes.md`, last line `TASK 38 COMPLETE` or `TASK 38 BLOCKED: <reason>`.
