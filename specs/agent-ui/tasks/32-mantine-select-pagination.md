# 32: Bridge: selects (options, clean failures, stock Mantine) and unnamed pagination

Model: opus. Depends on: 28. Read with: `README.md`, `_launch-notes.md`.

## Goal

Task 30 found two real interaction bugs on stock Mantine 9, worked around in the playground (`reports/30.md`, "Found outside scope"). Fix them in the bridge and remove the workarounds, so the playground uses stock components and proves the fix.

1. `choose` fails on a non-searchable `Select` or `MultiSelect`: ``clear()` is only supported on editable elements``. Mantine draws these as a read-only input; `choose` clears it first.
2. Mantine's default `Pagination` previous and next buttons have no accessible name, so the revealer (`pagerButton` in `revealer.ts`, which looks for buttons named next or previous) can't turn pages, and rows past page 1 are unreachable.

The user played with the playground on 2026-12-06 and found three more problems in the same area (the transcript is summarised here):

3. **The agent can't see a select's options.** Asked "which languages do we have", `find` and `see_screen` showed only `select "Language" = "English"`; a closed dropdown renders no options, `data()` had none, so the model probed with `choose("Language", "__list_options__")`.
4. **A failed `choose` leaves junk in the field.** That probe typed `__list_options__` into the (searchable) select and left it there; a failed `choose("Language", "Hebrew")` left `Hebrew`. A failed step must leave the page exactly as it was.
5. **The failure didn't list the options.** "showed no options for Hebrew" was true but useless: the option was `עברית`. With the options listed, the model picks the right one itself (facts, not rules).

## Read

- `reports/30.md` (the two items, the exact errors, the workarounds), `apps/playground/src/` (where the workarounds are: `searchable` on every Select and the MultiSelect; `getControlProps`/`getItemProps` naming the pager).
- `packages/bridge/src/driver.ts` (`choose`, `fill`), `revealer.ts` (`pagerButton`), `naming.ts` (inferred names).

## Owned paths

- `packages/bridge/**`, `packages/types/**`, `apps/playground/**` (only removing the two workarounds).

## Do

1. `choose` on a read-only combobox input opens it and picks the option without clearing or typing; on an editable one it keeps today's behaviour. Same for `MultiSelect` (add and remove values). Test on stock Mantine `Select`, `MultiSelect` (searchable and not), and keep the existing library tests green.
2. Pagination with unnamed controls: recognise a pager from structure (a group of buttons where page numbers are names, one has `aria-current="page"`, and unnamed buttons sit at the ends with chevron icons), name its ends "previous page" and "next page" as inferred names, and turn pages through it as today. Test on stock Mantine `Pagination`, and on the existing pager fixtures.
3. Options as facts: `find` and `see_screen` list the options of selects, comboboxes, listboxes and radio groups (capped, for example 20 with a count of the rest), opening and closing a custom dropdown quietly when its options aren't rendered, and leaving focus and value as they were. Native `<select>` options come straight from the DOM.
4. Clean failures: a failed `choose` (or `fill` on a combobox) restores the field's value and text exactly, closes anything it opened, and the error lists the available options, closest matches first. A test reproduces the user's transcript on the playground's Settings page: probing with an unknown option and choosing "Hebrew" leave `English` in place and the error lists `עברית`.
5. Remove both workarounds from the playground; its mock e2e stays 10/10.
6. All suites green: bridge, playground e2e, demo e2e, agent-benchmark e2e, and `pnpm bench:check` once (about $0.35), since `see_screen` answers grow. Keep `see_screen` within its 8,000-character size test.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter playground e2e && pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e
```

## Done when

- All five problems fixed with tests (stock Mantine, the transcript case); the playground has no workarounds; suites and `bench:check` green.
- Report written per `_launch-notes.md`, last line `TASK 32 COMPLETE` or `TASK 32 BLOCKED: <reason>`.
