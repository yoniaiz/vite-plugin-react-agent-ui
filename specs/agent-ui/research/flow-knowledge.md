# Teaching the agent the app's flows (task 13)

Measured on 2026-12-06. Model `claude-sonnet-5-5` (alias `sonnet`), Claude Code CLI 2.1.337, `--headless`, 1280×900. Every arm ran on its own frozen copy of `packages/` through `AGENT_UI_PLUGIN`. Raw runs: `benchmarks/real-apps/results/2026-12-06-13-*`.

## The question

10f-r left one task below browser tools: A1 on Actual Budget, adding a transaction. To do it, the agent has to know four things the task's words don't say:

1. "Add New" opens a draft row.
2. Its cells become inputs only while you edit them.
3. The row saves with its own "Add" button, not "Add account".
4. Dates are typed MM/DD/YYYY.

Task 13 tried four ways to close the gap, from least to most developer work.

## First, two things that changed the baseline

- **The "Payee field" bug (fixed in every arm).**
  - A target with a kind word, such as `"Payee field"`, now opens the cell under that column, the same way the bare `"Payee"` does.
  - `expect` on a cell that has closed reads the cell's text.
  - When a column header and the field under it share a name, the field wins.
  - The answer's `values` re-read a closed cell, so a date the app did not accept shows its real value (`01/01/2017`), not the typed one.
- **On Actual, 10f-r's A1 row did not run 10f-r's bridge.** The plugin reuses a pre-bundled runtime when the input files it saw last time are unchanged. It did not check that those files belong to the plugin copy being run.
  - Actual's cache was built at 08:47 from another frozen copy (`<scratchpad>/snap`), which has no 08b live layer.
  - The 10f-r rows for Actual therefore measured that older bridge. This is also why 10f-r saw no `wait_event` on Actual.
  - My first arm A set hit the same stale bundle: 0/3, 30 calls (kept as `13-armA-stale-bundle`). That makes the bridge 10f-r really ran 1/6 on A1.
  - Fix: the cache key now includes the plugin's own `core.ts`, with a unit test. The runner also refuses an app whose bundle came from another copy (`setup.<app>.bridge.bundle` in `results.json`).
  - Every arm below shows `fromPlugin: true`.

## Arms on A1 (3 runs each)

"Saved at" is the call in which the row's Add was pressed. Medians are over the three runs.

| Arm | Correct | Calls (median) | Text read | Tokens | Cost (median) | Saved at call (runs 1, 2, 3) |
| --- | --- | --- | --- | --- | --- | --- |
| Browser tools (10c) | 3/3 | 15 | 230.8k | 441.2k | $0.198 | |
| Baseline (10f-r, on the stale bundle) | 1/3 | 19 | 9.0k | 201.4k | $0.099 | 6 (wrong date), none, 21 |
| **A**: tool behaviour, with the fix | **3/3** | **7** | 116.1k | 94.4k | **$0.049** | 6, 5, 3 |
| A+B, flows at the end of `see_screen` | 3/3 | 8 | 118.3k | 100.5k | $0.047 | (flows were not read; see below) |
| A+B, flows first | 2/3 | 27 | 335.6k | 466.7k | $0.171 | none, none, 26 |
| A+B′, flows first, test ids marked as not targets | 2/3 | 21 | 177.5k | 357.7k | $0.143 | 2, 4, 2 (wrong date) |
| **A+C**: developer note | **3/3** | 9 | 115.7k | 120.2k | $0.065 | **2, 2, 2** |

The large "text read" in every new arm comes from one `see_screen` call of about 109k characters on Actual. Most of it is 08b's live `data` and `actions` lists, which the stale bundle never loaded. See "Found outside scope".

## What each variant did

### A: tool behaviour, no new data

- **What changed.**
  - The `run` and `see_screen` descriptions now tell the agent to call `see_screen` once first on a screen it has not seen, when the task's words don't make the steps obvious.
  - A failed step's error now ends with `On screen now, <where>: …`. That is the open dialog's controls, the controls that appeared during the call, or the controls and text around the focused field or the edited row. For example: `field "Bank of America > Date field" = "01/01/2017", button "… > Cancel", button "… > Add"; its text reads "01/01/2017 Kroger"`.
- **Effect on A1.**
  - All 9 A-based runs called `see_screen` first.
  - Most first scripts still typed `2017-01-15`. The re-read of the closed date cell then showed `01/01/2017`, and the next script fixed it to `01/15/2017` before saving.
  - 3/3 at a median of 7 calls, against 15 for browser tools.
- **Other apps.** The description change applies everywhere. The regression set below covers it.

### B: flows learned from the app's own tests

- **How it works.**
  - `packages/code-reader` reads every `*.test|spec|cy|e2e.*` file under the Vite root and the relative files they import (page objects, fixtures). It parses them with TypeScript and turns each `test`/`it` into a flow:
    - Playwright `getBy*`/`locator` chains, `click`/`fill`/`pressSequentially`/`check`/`selectOption`/`keyboard.press`;
    - page-object fields and methods, inlined with their arguments, so `if (entry.payee)` follows the call's object;
    - Testing Library `user.click(screen.getByRole(…))`;
    - Cypress `cy.get/contains(...).click/type`;
    - `expect(…).toHaveText/toBeVisible/…` as checks.
  - The flows reach the page in the app map.
  - `see_screen` shows the flows that start at a control on screen: grouped by that control, the shortest flow that fills something, plus the other titles. `see_app` finds flows by words, and lists them for a screen.
- **What it learned.**

| App | Test files | Helper files | Tests | Flows | Notes |
| --- | --- | --- | --- | --- | --- |
| Actual Budget | 195 | 319 | 1,660 | 276 (163 from `e2e/`, 113 from component tests) | Has the exact add-transaction flow: `Transactions > creates a test transaction (e2e/transactions.test.ts:269)`. No test ever types a date, so the date format is not in any flow. The flows add about 108 KB of JSON to the map chunk. |
| shadcn-admin | 21 | 23 | 128 | 21 | All are Testing Library component tests (config drawer, command menu, user dialog). The task editor's tests render the drawer alone, so no flow says it opens from the row menu (S1's extra call). |
| Posters Galore | 0 | 0 | 0 | 0 | The demo has no tests of its own. react-admin's tests live outside the demo's Vite root, in `cypress/` (11 files, mostly CSS selectors) and `packages/`. |

- **What it cannot read.**
  - Steps through locators it can't resolve: 1,567 such actions on Actual, mostly unit tests acting on variables from helpers it doesn't follow.
  - `expect.element(…)` (Vitest browser mode) and `fireEvent.change` values.
  - Loops, taken once.
  - Conditions it can't decide, which are taken as true.
  - Dynamic titles.
  - Anything that only shows in a screenshot assertion.
  - It also can't say which screen a flow starts on, so it matches by the first control's name.
- **Effect on A1: it made things worse.**
  - With the flows at the end of `see_screen`, after about 105k characters of live data, no run used them: 3/3 at 8 calls, the same as A.
  - With the flows first, the agent copied their test-id paths as targets (`fill("new transaction > row > payee > field", …)`) in all three runs, 3 to 6 calls each. These paths never resolve, because the bridge addresses things by their words. Result: 2/3, median 27.
  - Marking test ids as `[testid …]` and saying they are not targets (B′) stopped the copying. The flow then shaped the first script (saved at call 2 in two runs), but it carries no date format. One run saved `2017-01-01`. Result: 2/3, median 21.
- **Not kept.** The code is saved unapplied at `<scratchpad>/13-variant-b-not-kept.patch` (scratchpad, may be cleared).

### C: developer notes

- **What changed.**
  - Controls carry `aria-description` (or `aria-describedby` text) as `described "…"` in `see_screen` and as `description` in script data.
  - `data-agent-note` on any element applies to everything inside it.
  - `see_screen` lists the notes on screen under `notes`.
  - A `run` or `operate` answer lists the notes of where its steps landed, nearest first and once per call. Failed steps count too.
  - Notes inside `data-agent-hidden` are never shown.
- **The note used.** For the measurement, the runner put one note on Actual's register at run time (`--notes`, an init script; Actual's files were not changed):

  > To add a transaction, press Add New: a draft row opens at the top of the register. Press each of its cells (Date, Payee, Notes, Category, Payment) to type into it, then press the row's Add button; dates are typed as MM/DD/YYYY.

- **Effect on A1.**
  - In every run, `see_screen` showed the note.
  - The first script then did the whole entry: Add New, `01/15/2017`, the cells, the row's Add. It was correct in all three runs (saved at call 2, 3/3).
  - The median is 9 calls, not 2, because the agent then spent 5 to 9 calls looking for the saved row. Actual's register rows are `div`s that the bridge's change report does not list, and `see()` returning an object cost one call in each run (10f-r follow-ups 4 and 5).

## Regression check with the kept changes (A+C, once each)

| Task | 10f-r | A+C | Notes |
| --- | --- | --- | --- |
| A2 cross-screen | 3/3, 6 calls, $0.050 (stale bundle) | yes, 9 calls, $0.137 | `go("Rules")`, fill, pick, save. Two `see_app` calls, then a final `see_screen` of 28k characters to verify |
| S1 operate | 3/3, 4, $0.024 | yes, 4, $0.074 | `see_screen` first (14k characters), then one script |
| S2 cross-screen | 3/3, 3, $0.023 | yes, 4, $0.076 | `see_screen` first (14k), then the same script as before |
| P1 operate | 3/3, 13, $0.122 | yes, 16, $0.175 | `see_screen` first (11k). It still worked out the filter URL as in 10f-r |
| P2 cross-screen | 3/3, 6, $0.040 | yes, 5, $0.064 | `see_screen` first (6k), then one script and two fixes |

- **Nothing got worse in correctness: 5 of 5.** Calls are about the same: one fewer on P2, the same on S1, one more on S2, three more on P1 and on A2. These are single runs.
- **Cost rose on every task, by $0.02 to $0.09.** The new "call `see_screen` once first" rule makes the agent take one 6k to 28k character `see_screen` where 10f-r went straight to `run`. Most of that answer is the live layer's `data` and `actions`. The rule pays off where the flow is not obvious (A1). On screens where the words are enough (S1, S2), it is an extra read.
- **Total for the regression set: $0.608.**

## Recommendation

- **Keep A** (with the bug fix) as the default. It needs no data from anyone, and it took A1 from 1/3 to 3/3 at 7 calls.
  - Its "look once first" rule costs a `see_screen` on every new screen: +$0.02 to $0.09 a task in the regression set.
  - That cost is mostly the size of `see_screen`'s live lists, which should be capped (below), not a reason to drop the rule.
- **Keep C** as the optional layer. It is the only variant that gave the agent the app's own rules, the date format among them. With it the work was right in the first script every time. It costs the developer one or two sentences on the screens where the flow is not obvious, and nothing anywhere else.
- **Don't ship B as built.**
  - Tests know the flow but not its words: they name controls by test ids and CSS, which the agent then copies.
  - They also don't know a person's details, such as the date format, because tests pass values that need none.
  - On these three apps it found the right flow on one app (Actual), nothing useful on shadcn-admin, and nothing on Posters Galore.
  - The idea could come back as something the bridge uses itself rather than text for the agent. For example, resolving `[testid …]` segments as a fallback, so a learned flow becomes runnable. That would need its own measurement.
- **Are developer notes still needed when B works?** Yes, on this evidence. Even where B found the exact flow, it could not supply the input format, and that cost a wrong save in each B arm. C supplied it in one sentence.

## Found outside scope

- **`see_screen` on Actual is about 109k characters**, almost all of it 08b's `data` and `actions` lists (every hook and exported function on the page). A task that calls `see_screen` once pays about 27k tokens for it. The `data` and `actions` lists need a cap or a summary.
- **The saved row is not visible to the agent on div-based grids.** The change report watches `li, tr, [role=row]`, and Actual's register rows are none of these. All arms spent calls looking for the new row (10f-r point 4).
- **`see()` returning an object** cost about one call per run in every arm (10f-r follow-up 5).
- **The 10f-r A1/A2/A4 rows on Actual ran the 10f-a-era bridge** (see the top section). They should be rerun if those rows are quoted.
