# Optimization results (task 12)

Written 2026-12-06. Each idea from `optimization-ideas.md` and the five "test in 12" picks of `libraries-and-apis.md` (task 17) is weighed against the "Phase 1 final" numbers in `benchmarks/real-apps/RESULTS.md`. The tested ones have their numbers, decision and reason further down.

## Where the time and failures are now

These were read from the 18 phase-1-final call logs (`calls.jsonl`, each call's `ms` in the page) before triage. Then they were checked with no-model probes in `benchmarks/real-apps/results/2026-12-06-12-probe/`.

- **Bridge time is a large share of wall time on Posters Galore, and small elsewhere.**
  - P2: 46 s of the bridge in 60 s runs (runs 1, 2). P1: 12–16 s of 30–44 s.
  - A1, A2, S1 and S2: 1.2–3.2 s of 12–18 s.
- **`go` waits its full 10 s cap on every Posters screen.** Arrival waits for a heading or label the map expects. On react-admin those are translation keys (`resources.products.filters.best_sellers`), which never show. The probe: `go("/products")` 10.1 s, `go("/")` 10.1 s, `go("Posters")` 0.8 s.
- **Every click on MUI waits 600 ms for an animation that never ends.** MUI's focus ripple (`MuiTouchRipple-childPulsate`, 2.5 s, infinite) runs after each click. `settle` waits for running animations up to its 600 ms cap. The probe: 690 ms per checkbox toggle on Posters reviews; P1's 18 toggles took 9–13 s.
- **The first `run` loads the box once.** It takes 432 ms cold, against 22 ms warm.
- **Failures and extra calls** (RESULTS.md "Every failure and extra call"):
  - `fill` checked before blur (A1 run 3, the one failure). Decided fix 1.
  - `go("Posters")` went to `/invoices`: 1–2 calls in every P2 run. Decided fix 2.
  - `data("reviews")` returned an object where the script expected a list: 1–2 calls in P1 runs 1 and 2.
  - A guessed button name and `choose` on radios: 1 call each in 3 of 18 runs.
- **Tool descriptions:** `run` with the live line is about 3.2k characters (about 800 tokens), against 41k–160k tokens per run.

## Triage

Chosen ideas are in bold. "Gain" is against the numbers above.

| # | Idea (source) | Likely gain | Change | Test cost | Decision |
| --- | --- | --- | --- | --- | --- |
| T1 | **`go` stops waiting when the screen has arrived but none of the map's texts show** (new, from profiling; replaces "how long the bridge waits to settle", 02, for navigation) | About 10 s per `go` on Posters; P2 spent 20–40 s per run on it | a few lines in `navigate.ts` | probe, browser tests, final rerun | **test** |
| T2 | **`settle` does not wait for animations that never end** (merges "how long the bridge waits for the page to settle", 02) | About 600 ms per click on MUI; P1's 18 toggles go from about 11 s to about 1 s | one filter in `driver.ts` | probe, browser tests, final rerun | **test** |
| T3 | **Alias `@testing-library/dom` to a `getConfig` stub** (17 rank 1; also the redundancy audit, since it carries a second `dom-accessibility-api`) | −38 KB gzip of the 61 KB engine chunk, same behavior | plugin pre-bundle alias, drop the dependency | size, all suites | **test** |
| T4 | **`data()` on a package's list context gives the record list first** (new, from 16's "found outside scope") | 1–2 calls in 2 of 3 P1 runs | small, in `live` | probe, final rerun | **test** |
| T5 | Actionability and hit-target check (17 rank 2) | No run failed or lost a call to a covered control | ~40 lines, risk of false "covered" | browser fixture | skip: no observed failure to fix |
| T6 | Playwright `roleUtils` instead of `dom-accessibility-api` (17 rank 3) | No failure traced to a wrong name; 0 of 383 task-screen controls unnamed after fallbacks (10f-r) | +4.4 KB, an Apache-2.0 copy to re-pin by hand | name agreement | skip: no observed failure; adds a license question |
| T7 | Native WebMCP without the skill (17 rank 4) | Does not move phase-1 numbers: the runs call our tools directly | a new runner arm and a Playwright MCP install | model runs | skip: a discovery question, not an optimization of the measured rows |
| T8 | Dev-only `data-agent-src` (17 rank 5) | 0 unnamed task-screen controls left to name | transform plus bridge join | map join share | skip: no gap to close on the task screens |
| T9 | QuickJS WASM when CSP allows (04a) | Scripts run in 1–50 ms; no gain on interaction tasks | runtime choice plus CSP check | size and time | skip: box time is not where the time goes |
| T10 | Preload the box when an agent connects (orchestrator) | 0.4 s once per run, about 3% of a 12 s task, inside run-to-run noise | one line | probe | skip: too small to show beyond noise |
| T11 | Share sucrase between box and markup checker (07a) | Rendering only (phase 2) | — | — | skip: phase 2 |
| T12 | Load sucrase only when a component is defined (04b) | 48 KB gzip of a lazy chunk on the first `run`, part of the 0.4 s above | box loader | size | skip: folded into T10's reason |
| T13 | Measure and trim the bridge bundle with user-event and dom inside (02) | — | — | — | merged into T3 |
| T14 | Per-component cache of the code reader walk (05a) | Dev server only; no agent-facing gain shown | cache | map completeness | skip: not on the agent's path |
| T15 | Incremental vocabulary on file change (06a) | About 290 ms per edit in dev; vocabulary serves rendering | — | — | skip: phase 2 and dev-only |
| T16 | Skip the tsconfig rescan in `update` (05a) | About 2 ms | — | — | skip: 2 ms |
| T17 | Read the page once per step (02) | 17 measured the name pass at about 30 ms of a step; T1 and T2 are where the step time goes | cache with invalidation | browser tests | skip: profiling shows waits, not reads |
| T18 | Open only the closed places whose names match the path first (02) | `find(closed)` 3.9 s on Posters, through table pages, not places | — | — | skip: the time is in paging, and the target was found |
| T19 | Shorten the `operate` answer (02) | `operate` is not listed; `run` answers are already small (14) | — | — | skip: done by 14 for `run` |
| T20 | `user.paste` for long values (02, 17 rank 13) | Task values are under 30 characters | — | — | skip: no long values in the tasks |
| T21 | Haiku instead of Sonnet (02) | A model choice the agent makes, not a product change | — | model runs | skip: not ours to optimize |
| T22 | Task paraphrase set (02) | Method, not an optimization | — | model runs | skip: method |
| T23 | One FFI call per plain value in the box (04a) | Data tasks pass at most a few hundred rows | — | — | skip: ms on these tasks |
| T24 | One warm box per page (04a) | `run` overhead is 22 ms warm | — | — | skip: 22 ms |
| T25 | Tune box budgets (04a) | No false stop in any run | — | — | skip: nothing to fix |
| T26 | Script error columns (04a) | Failed scripts were fixed in one retry in the final runs | — | — | skip: no gain to show |
| T27 | Release per-render box functions (04a) | Rendering only | — | — | skip: phase 2 |
| T28 | Cache sucrase output (04a) | Rendering only | — | — | skip: phase 2 |
| T29 | Compact map in production (05a) | Production size, not measured in phase 1 | — | — | skip: no runs use production builds |
| T30 | Map cache on disk (05a) | About 1 s once per dev-server start | — | — | skip: dev start only |
| T31 | Group repeated items in `see_app` (05a) | Cross-screen tasks used `see_app` at most once, and the answers are small | — | — | skip: little to save |
| T32 | Pair `*Label` with control in `*Item` (05a) | Labels on shadcn-admin already come from 06b and 10f-a | — | — | skip: done |
| T33 | Resolve data tags per list item (05a) | Unresolved count only; no task failed on it | — | — | skip: no failure |
| T34 | Check the map against the live page (05a) | A quality score, not a speedup | — | — | skip: method |
| T35 | Drop the live layer's per-instance provider (08a) | +2.7 ms mount at 2,000 rows | — | — | skip: ms |
| T36 | Cache per-instance views in live (08a) | `data()` 12 ms at 2,001 instances | — | — | skip: ms |
| T37 | Cache shape and sample by identity (08a) | Same as T36 | — | — | skip: ms |
| T38 | Reuse the code reader's parsed source in the live transform (08a) | About 1.1 s once at dev-server start | — | — | looked at in the redundancy audit (two parses of one file) |
| T39 | Size of the `data()` sample (08a) | Data tasks read whole data through `data()` in the script | — | model runs | skip: no failure from the sample |
| T40 | Tune `FEW_FILES` (08a) | No data task missed its data | — | — | skip: nothing to fix |
| T41 | Mantine names carry their description (05b) | Demo only; Chrome computes the same name (17) | — | — | skip: not on the real apps |
| T42 | Index `see_app` words once per map version (05b) | ms | — | — | skip: ms |
| T43 | Capture `createBrowserRouter` for a real push (05b, 17 rank 7) | No failure from scroll or navigation type | — | — | skip: no failure |
| T44 | One tool call per Bash command for browser rows (10c) | Concerns the browser baseline, which is not rerun | — | — | skip: baseline method |
| T45 | Trimmed vocabulary for the checker (07r) | Rendering only | — | — | skip: phase 2 |
| T46 | Name box components with `defineProperty` (07r) | Rendering only | — | — | skip: phase 2 |
| T47 | Auto `go` when the target is on exactly one other screen (orchestrator) | No final run lost a call to a missing `go`; the P2 calls were lost to the wrong screen (decided fix 2) | — | — | skip: no lost call to fix |
| T48 | Cap the first `see_app` answer (orchestrator) | shadcn-admin has 25 screens; the answer is small | — | — | skip: little to save |
| T49 | Load prop doc comments only for `see_design` detail (06b) | Rendering only | — | — | skip: phase 2 |
| T50 | `choose` on a radio or a group of radios picks the radio (new, from S1 run 2 and S2 run 3) | 1 call in 2 of 18 runs; the error already led to the fix in the next call | group naming for S1 | — | skip: small, and S1 needs the group's name, which the page does not give |
| T51 | Shorter tool descriptions (02, 04b) | About 800 tokens of 41k–160k per run | — | three model sets | skip: under 2% of tokens, at a correctness risk |

## Decided work (not triaged)

1. `fill` checks the value again after the field loses focus.
2. `go` matches a screen by exact name or path segment before partial matches.
3. Readiness report without axe-core; oxlint kept only if it finds a gap that matters.
4. Redundancy audit.

## Tested ideas

All timings below are from no-model probes. Each one starts the real app with the plugin line, opens the task's start screen in headless Chromium, and calls the bridge's tools directly. The scripts and their output are in `benchmarks/real-apps/results/2026-12-06-12-probe/` (`probe.mjs`; `*-before.json` against `*-after1.json`/`*-after2.json`). All of them ran under the `bench` lock. The model-run check of everything together is the final rerun ("After task 12" in `benchmarks/real-apps/RESULTS.md`).

### T1. `go` waits only for map texts that can show

- **Hypothesis.** Arrival waits until a heading or label the map expects appears, capped at 10 s. On react-admin those texts are translation keys (`resources.products.filters.best_sellers`) or headings with data in them (`Invoice {record.id}`), which never appear as written. So every `go` on Posters waits the full 10 s.
- **Change** (`packages/bridge/src/navigate.ts`, 8 lines):
  - The data parts of a text (`{…}`) are cut out, and what is left is trimmed.
  - Texts shaped like a translation key (dotted words, no spaces) are dropped.
  - When nothing is left to wait for, arrival is the first change in the page, as 05b already did for screens with no texts. After that, `settle`.
- **Measure.** `go` time on Posters, from `/#/`:

| Call | Before | After |
| --- | --- | --- |
| `go("/products")` | 10,122 ms | 163–500 ms |
| `go("/")` | 10,105 ms | 962–967 ms |
| `go("/products")` again | 10,092 ms | 500 ms |

  In phase 1 final, P2 runs 1 and 2 each spent about 35 s of their 60 s in three such calls.
- **Caught on the way.** With T1 alone, the script's next step ran before react-admin had loaded its rows: 0 product links right after `go`, 24 four seconds later. The 10 s wait had been covering for the data load. That is fixed by the loading wait below, which was needed for T2 as well.
- **Test.** `hash-routes.spec.ts`, "go does not wait for map texts that cannot show". It fails without the change (10 s) and passes with it (243 ms).
- **Decision: keep.** About 10 s per `go` on a react-admin app, a few lines, and the same rule as before for screens whose texts do show.

### T2. `settle` does not wait for animations that never end, and waits while the page says it is loading

- **Hypothesis.** `settle` waits for running animations, up to 600 ms. MUI starts an endless focus ripple (`MuiTouchRipple-childPulsate`, 2.5 s, infinite) on every click, so every click on MUI waits the full 600 ms for nothing.
- **Change** (`packages/bridge/src/driver.ts`):
  1. Animations whose end time is `Infinity` are not waited for.
  2. When an indeterminate `progressbar` or an `aria-busy="true"` region is shown, `settle` waits until it goes, up to 5 s, then for the page to go quiet. An indicator still there at 5 s is ignored from then on, so a spinner that never stops costs 5 s once, not on every step.
  - Part 2 is a person's signal that the page is loading. It replaces the accidental waits that T1 and part 1 removed. A trace on Posters: the progressbar shows at 85 ms after navigation, and the rows arrive at 425 ms.
- **Measure.** Posters reviews:

| | Before | After |
| --- | --- | --- |
| first `toggle` call (one checkbox, with `find`) | 1,046 ms | 710–725 ms |
| 5 checkbox toggles in one script | 3,448 ms (690 ms each) | 1,352–1,362 ms (270 ms each) |
| `go("/products")`, then the product links | 10 s, 24 links | 0.5–0.9 s, 24 links |
| `find("Cat Nose", { closed: true })` after `go` | found | found (with the loading wait; not found with part 1 alone) |

  P1's scripts toggle 12–18 checkboxes in one call, which took 9–13 s in phase 1 final.
- **Tests.** `motion.spec.ts`:
  - A finite 400 ms animation is still waited for; an endless one is not (under 400 ms).
  - A step after a button that shows a progressbar for 700 ms finds what loaded.
- **Decision: keep.** About 400 ms per click on MUI, and loading is now waited for on purpose instead of by accident.

### T3. `@testing-library/dom` replaced by a `getConfig` stub

- **Hypothesis.** user-event imports only `getConfig` from `@testing-library/dom`, but bundling that import brings in all of it: aria-query, pretty-format and a second copy of dom-accessibility-api.
- **Change.**
  - `packages/bridge/src/dom-stub.ts` (9 lines) returns the library's defaults: `asyncWrapper` and `eventWrapper` run the callback, and `getElementError` makes an `Error`.
  - The plugin's pre-bundle aliases `@testing-library/dom` to the stub (`packages/vite-plugin/src/bundle.ts`), and so does the bridge's own test app.
  - `@testing-library/dom` is removed from the bridge's dependencies. It stays installed as user-event's peer, but nothing of it is bundled.
- **Measure.** The plugin's production pre-bundle, gzip of the engine chunk (the part that loads on the first call):

| | Unminified | Minified |
| --- | --- | --- |
| Before | 115.6 KB | 80.8 KB |
| After | 65.9 KB | 45.9 KB |

- **Tests.**
  - `bundle.test.ts`, "the runtime bundle carries user-event without @testing-library/dom". It fails without the alias.
  - Every bridge, plugin and demo suite is green.
- **Decision: keep.** −35 KB gzip (−43%) of the engine, with the same behavior.

### T4. Say what `data()` returns

- **What the runs showed.** In P1 runs 1 and 2, the first `data("reviews")` script called `d.find((x) => x.component == "BulkAcceptButton")` and `d.find((x) => x.sample && x.sample.data)`. The model took `data()` for the list of items that `see_screen` shows (`id`, `component`, `sample`), not for the data itself. The shape of react-admin's list context was not the problem: `see_screen` shows it in `shape` and `sample`. Changing `data()` to return the record list would not have helped those scripts, and it would lose `total`.
- **Change.** One sentence in the `run` description (`packages/bridge/src/tools.ts`): `data(words)` now "returns the value of the one data item that best matches the words, whole: the full form of its sample in see_screen, not the list of items".
- **Measure.** In the final rerun's P1 runs, count the scripts that treat `data()` as the list of items. Phase 1 final had 3 such scripts, in 2 of 3 runs.
- **Result (final rerun, P1 × 3).** 0 of 8 `data()` scripts took the result for the list of items. Every one read `.data` or the records on its first try. P1's median went from 9 calls to 6.
- **Decision: keep.** One sentence, and the mistake it targets did not come back.

## Decided work

### `fill` checks the value after the field loses focus

- **Change** (`packages/bridge/src/runner.ts`).
  - After a plain `fill`, the field is blurred, the page settles, and the value is read again: from the field, or from its cell's text when the field closed.
  - The step fails when the value went back to what it was before the fill: `filling "Date" didn't hold: when the field lost focus it went back to "01/01/2017"`.
  - A field that reformats the value (for example `5` to `5.00`) passes. The step's change and the answer's `values` show the kept value.
  - Autocompletes are left out, because their pick already checks the value.
  - Before blurring a cell, its row is remembered, so the next cell in the same row is still found once the editor closes. Without that, three of the Actual-like grid tests broke.
- **On Actual.** Run 3's failing first script ran again with no model (`actual-a1-after1.json`). It now stops at step 2 with that message, and Add is never pressed. Before, it saved the row with the date 01/01/2017.
- **Tests.** `blur.spec.ts`:
  - A value put back on blur fails before Add runs.
  - A kept value and a reformatted value both pass and report what the field kept.

### `go` matches an exact name before partial words

- **Change** (`packages/bridge/src/app.ts`). For a `go` target in words, the last segment of the target is first matched exactly against four things:
  - a link on the page with that name that leads to a map screen;
  - a screen's last path segment;
  - its component name;
  - a link text or heading in the map.
  One exact screen wins. Several are scored as before, among themselves. With none, the old scoring runs.
- **Why the link.** On Posters the "Posters" menu item's text comes from a translation, so the map has no "Posters" for `/products`. The only screen with the word was `/invoices`, through its heading "Posters Galore".
- **On Posters.** `go("Posters")` reaches `/products`; it went to `/invoices` before (`posters-go-after2.json`).
- **Test.** `hash-routes.spec.ts`: `go("Posters")` and `go("Catalog > Posters")` take the page's link over the heading "Posters Galore".

### Agent readiness without axe-core and oxlint

- **Change.**
  - The page check is now the bridge's own reader: every control it finds with no accessible name is reported, as a field with no label or a control with no name.
  - The suggested name comes from `title`, `name` or the icon, as before, and otherwise from the name the bridge infers. For row checkboxes the suggestion is `…`, not the whole row text.
  - The hidden-icon rule is the same code, run directly instead of through axe.
  - The code check (oxlint) is removed, with the build summary's code part. The summary keeps what the last dev run saw.
  - The report drops the `check` and `rule` fields, which only told the two checkers and axe's rules apart.
  - The page's route matching now uses the bridge's `appPath` and `currentScreens` (see the audit).
- **Findings per app.** Same screens, same probe (`readiness-<app>-axe.json` against `readiness-<app>-bridge.json`):

| App | axe page check | bridge page check | oxlint |
| --- | --- | --- | --- |
| Posters Galore | 214: 96 unlabelled row checkboxes, 105 hidden icons, 13 unnamed category images | 203: the same 96 checkboxes, 102 hidden icons, and each list's search box named only by its placeholder (5); no images | 0 |
| Actual Budget | 17 (13 on `/budget`, 4 on `/reports`) | 24 (the same 17, 3 more title-bar buttons, and the sidebar search box named only by its placeholder on 4 screens) | 6 |
| shadcn-admin | 5 | 8 (the same, and the filter box named only by its placeholder on 3 screens; filter comboboxes counted as fields) | 1 |
| Demo | 3 (`apps/demo/e2e/agent-readiness.spec.ts`) | the same test passes (at most 3) | 0 |

- **What changed in coverage.**
  - Lost: images with no name (Posters' 13 category images). Images are not controls, and the agent reached each category by its text.
  - Gained: fields whose only name is a placeholder. axe takes the placeholder as the name; the bridge infers a name from it, but a placeholder is not a label.
- **oxlint, kept only if it finds a gap that matters to an agent and that the bridge's list misses.** Its 7 findings on the three apps and the demo:
  - 3 `onClick` on a `span` or `div` in Actual. All three are wrappers that stop a click from reaching something else: a tooltip inside a checkbox label (`BySaveAutomation.tsx:192`) and two popover boxes (`FormulaEditor.tsx:442`, `:498`). None is a control an agent would press.
  - 2 `td` in Actual's net-worth graph tooltip. Not controls.
  - 1 label not tied to its field in Actual's columns modal. The field has no name, so the bridge's list reports it when the modal is open.
  - 1 icon button with no text in shadcn-admin's chats. The bridge's list reports it on `/chats`.
  So oxlint is removed too.
- **Cost.**

| | Before | After |
| --- | --- | --- |
| Plugin dependencies | `axe-core` (MPL-2.0), `oxlint` (with a native binary) | none |
| Loaded in the dev page at start | axe-core, 182 KB gzip | the readiness chunk, 3.1 KB gzip |
| Loaded later | nothing more | the bridge's reader, 9.7 KB gzip, 1.5 s after the page settles; it is the same chunk the first call loads |
| At dev-server start | an oxlint child process, 36–78 ms on these apps | nothing |
| Time per screen check | 11–40 ms | 5–41 ms |

- **Decision: done, as decided.** One license question (MPL-2.0) and one native binary are gone, and the check now agrees with what the agent's own reader sees.

### Redundancy audit

Every package's dependencies were checked against what imports them. Helpers defined more than once across the packages were compared.

| Removed | Where | Why |
| --- | --- | --- |
| `@testing-library/dom` | bridge dependency | user-event needs only `getConfig` (T3) |
| `axe-core` | plugin dependency | readiness uses the bridge's reader |
| `oxlint` | plugin dependency | found no gap that matters to an agent and that the bridge misses |
| `happy-dom` | render dev dependency | nothing in `render` uses it (the `happy-dom` test environment is in `box`) |
| `collapse`, `clip` in `code-reader/src/vocabulary.ts` | code reader | identical copies of the ones in `examples.ts`, which `vocabulary.ts` already imports |
| route matching in `readiness-page.ts` (`here`, `chain`, `patternOf`) | plugin | the same job as the bridge's `appPath` and `currentScreens`, which also handle optional params; the bridge's helpers now take any `{ base, screens }` with `id`, `path`, `parent`, `layout` |
| `columnHeader` in `readiness-page.ts` | plugin | the bridge's inferred name already comes from the column header |
| the `hash` field of the readiness facts | plugin | `base: "#"` says the same |

Looked at and kept:

- **dom-accessibility-api** is the one name computation left. The readiness page used axe's, and the stub removed the second copy that came with `@testing-library/dom`.
- **sucrase in `box` and `markup`, magic-string in `live` and `render`, typescript in `code-reader`, `live` and `render`.** Each is one library that the packages share, not two that do one job. Sharing one sucrase copy at runtime is rendering (phase 2).
- **The live transform parses each file a second time** (T38). The copies are not duplicated code, but the parsing work is done twice. It costs about 1.1 s once at dev-server start and does not touch the agent's calls. Left out.
- **`words` in five places.** Each splits text differently: names with accents, stems for data, identifiers into words, the markup checker's nearest names, the readiness icon names. One shared version would change what each one matches.
- **`tagName` in two code-reader files.** One handles fragments; the other is only called on elements.
- **`@mantine/hooks`** in `render`'s dev dependencies is the peer that `@mantine/core` needs.
- **`@types/*` and `typescript`** in each package are used by `tsc`, not imported.

## Final rerun

The real apps' interaction set ran again with every kept change in: x1 and x2 three times each, x4 once. The numbers are in `benchmarks/real-apps/RESULTS.md`, "After task 12".

| Over the 18 operate and cross-screen runs | Phase 1 final | After task 12 |
| --- | --- | --- |
| Correct | 17 | 17 |
| Calls | 134 | 85 |
| Wall time | 486 s | 272 s |
| Time in the bridge | 182 s | 59 s |
| Cost | $1.19 | $0.83 |

- Refuse or ask: 3 of 3 by asking, as before.
- The failure moved from A1, which the `fill` check fixed in all 3 runs, to P1 run 1. There, a second undoable Reject in react-admin dropped the first one before it was saved. That cause is in the app, not in these changes; see RESULTS.md.
- Spent: $1.14 of the $8 limit.
