# 31: Drag and drop, sliders, radio groups and native selects

Model: opus. Depends on: 39. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user asked for drag and drop before release, with a page in the playground to try it. The agent writes one step, `drag(source, target)`, naming the item and the place by their words, as every other step; the bridge chooses how to perform it and verifies the move took. Agreed design (2026-12-06): no drag library of our own and no new dependency; keyboard first when the item advertises it, pointer events otherwise, native HTML5 drag events for `draggable="true"`; verify after each attempt and try the next path; the app's own move action through the live layer as a last resort. Signature pads are a person's act: treat them as needing a person by default.

Also, agreed with the user on 2026-12-06 after comparing with UI SDK (which handles these in its own components): the controls task 02 listed as never exercised must work and be tested: sliders and range sliders (set a number, also from text like "90 days"; snapping to steps must be reported, not silently accepted), radio groups, and native `<select>` (single and multiple). Resize, canvas connections and other direct manipulation are not in scope.

Lighter checks, decided by the user on 2026-12-07 to save time: write each test before its fix (that is the before/after proof; don't swap old sources in to rerun tests); no per-screen agent runs (the final measuring run does them on the finished code); keep the lab probes (before/after) and one `pnpm bench:check`. Use the pattern lab's slider and drag screens (`apps/pattern-lab`) as well as the fixtures, and add an "After task 31" column to `research/pattern-matrix.md`.

Also a real bug task 39 found (`reports/39.md`): task 38's row rule gives no row to a button whose name is unique in its list (TanStack "Unstar" after starring), so `find("Margaret Lopez")` misses it. Fix it with a test first.

## Read

- `research/pattern-matrix.md` (sections 6, 7, Notes: dnd-kit's keyboard instructions are already in `see_screen`; MUI and native sliders already work), `research/ui-sdk-advanced-patterns.md` sections 8-9, `reports/39.md`.
- `research/libraries-and-apis.md` (acting and waiting; what user-event's pointer API does), `packages/bridge/src/driver.ts`, `script.ts`, `tools.ts` (the `run` description: add `drag` as a fact, no strategy rules), `runner.ts` (how a step verifies and reports changes, and new-row reports from 14).
- `reports/30.md` and `apps/playground/` (where the kanban page goes).
- The keyboard and pointer behaviour of dnd-kit, @hello-pangea/dnd and react-dnd (HTML5 backend), from their docs and source at the versions you install.

## Owned paths

- `packages/bridge/**`, `packages/types/**`, `packages/live/**` (only the last-resort move action, if needed), `apps/playground/**` (the new pages and their prompts), `benchmarks/patterns/**` (results), `research/pattern-matrix.md` (new column).

## Do

1. `drag(source, target, options?)` in `run` (and as a step kind): `source` and `target` are targets by words ("Fix login bug", "Done", "Done > top"). Also allow a position (before or after another item).
2. Paths, in order, each verified by reading the page back (the item's list, column or index changed) or the live data: keyboard when the item advertises keyboard dragging (for example `aria-roledescription="draggable"`, `aria-describedby` instructions, a drag handle); pointer (press, move in steps past the library's activation distance, release over the target), with user-event's pointer API; HTML5 drag events with a `DataTransfer` for `draggable="true"`. If none moved it, the step fails with what is on screen.
3. Through the gate like every changing step; marks apply to source and target.
4. Signature pads (a canvas inside a labelled region or a component whose name says signature) get "needs a person" by default, with a short message, and the readiness report says so.
5. Fixture tests in a real browser: dnd-kit (keyboard sensor and pointer sensor), @hello-pangea/dnd, react-dnd HTML5 backend, plain HTML5 drag; reorder within a list and move across lists; a drag that the library refuses fails with a clear message. Add the libraries as dev dependencies of the bridge's tests only.
6. Playground: a "Board" page (To do / Doing / Done cards, with one mainstream drag library used as its docs show) and a reorderable list, three suggested prompts. No real-model message (the final run covers agents).
7. Sliders, radio groups, native selects: `choose` / `fill` / `toggle` (or a `set(target, value)` if a new verb is clearly simpler; say why) work on: a native `input type=range`, a dual-thumb range slider, and the sliders and radio groups of Base UI, Radix and MUI (or the libraries already in the workspace and the real apps); a value off the steps fails or reports where it landed, never silently; native `<select>` and `<select multiple>`. Browser tests for each; add a playground page or extend an existing one with a slider and a radio group, with a suggested prompt.
8. Every suite green, listed explicitly: typecheck, unit, and the browser suites of bridge, live, box, render, vite-plugin, connect, playground (`--bypass-lock` if the user's dev server holds 5800), demo e2e, agent-benchmark e2e, cross-screen e2e; lab probes before/after; `pnpm bench:check` once (about $0.35) to show the description change didn't raise call counts. README "The tools an agent sees" gets `drag` in the list (minimal edit).

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter playground e2e && pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e
pnpm bench:check
```

## Done when

- `drag` works on all four library fixtures and the playground board, verified; signature pads need a person; sliders, radio groups and native selects tested on each library; suites and `bench:check` green.
- Report written per `_launch-notes.md`, last line `TASK 31 COMPLETE` or `TASK 31 BLOCKED: <reason>`.
