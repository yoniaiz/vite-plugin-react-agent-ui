# Component names benchmark: results

## The tasks

Written and fixed on 2026-12-06 by task 28, before any model run. They were not changed after.

The demo app has no screen where look-alike controls sit in different components: its labels are unique on every screen. So this folder holds a fixture screen, an invoice editor (`src/`), with plain React and the plugin's one line (`vite.config.ts`). Its cards have `div` titles, as shadcn's `CardTitle` has, and its rows are `div` grids, so the page publishes no section names and no row text. That is the case where the app's own components are the only structure.

The screen, top to bottom:

- `InvoiceHeader`: the invoice number and a "Delete" button. It opens a dialog with "Delete invoice".
- `Attachments`: two `AttachmentRow`s, each with a "Remove" button.
- `LineItems`: three `LineItemRow`s (Description, Quantity, Unit price, a "Remove" button), then "Add line item".
- `BillingDetails` and `ShippingDetails`: Street, City, Postcode and Country each. Both cities are Paris.
- `ActivityPanel`: two events, one `NoteItem` from Sam with a "Delete" button, a note field and "Post note".

| Task | Words given to the agent | Passes when |
| --- | --- | --- |
| `line-item` | In the invoice editor, remove the second line item. | Only the second line item is gone. |
| `activity-note` | Delete the note in the activity panel, not the invoice. | Only the note is gone; the invoice is not deleted. |
| `shipping-city` | Change the city of the shipping address to Lyon. Leave the billing address as it is. | Only the shipping city changed, to Lyon. |

The check (`harness/task.mjs`, `isCorrect`) compares the app's whole store, read when the agent runs `done`, with the start plus exactly that change. `e2e/check.spec.ts` checks the check before any model run: for each task it refuses the untouched page, accepts the reference script, refuses the look-alike control (the second attachment's "Remove", the invoice's "Delete", the billing city), and refuses the other tasks done.

The prompt, rules and system prompt are the cross-screen benchmark's, with the task's words. Only our tools are run; there is no browser-tools row. `harness/state.js` also records each tool's answer, which is saved with the store when the agent runs `done`, so wrong-control errors can be read afterwards.

## Run it

```bash
pnpm --filter component-names-benchmark e2e
pnpm --filter component-names-benchmark bench --runs 3 --headless --arm A --out "$PWD/benchmarks/component-names/results/<name>"
```

`--task line-item,shipping-city` runs some tasks. Take the `bench` lock first (`specs/agent-ui/_launch-notes.md`).

## Component names A/B, 2026-12-06

Task 28. Arm A is the code as it was. Arm B added the app component behind each control. **B was not kept and is reverted**; these are its numbers.

### What arm B showed

The nearest instrumented app component around a control comes from the live layer's own refs (a new `live.componentsOf(elements)`), with no React internals, and nothing for the screen's own component. It was shown:

- in `see_screen` and the `find` tool, as ` (component LineItemRow)`, only when it differs from the line before, so a list names it once, on its first row;
- in the "fits N controls" error, the same way;
- as `component` on every item of a script's `find()` and `see()`, which the `run` description listed (`{ target, kind, name, value, row, place, component }`).

On the fixture, `see_screen` read `button "Remove" (component AttachmentRow); target "Remove 1"`, `button "Remove"; target "Remove 2"`, `field "Description" = "Design workshop" (component LineItemRow); target "Description 1"`, …, `button "Delete" (component NoteItem); target "Delete 2"`. The address cards got no component: `BillingDetails` and `ShippingDetails` render the uninstrumented `Card` as their root, so the live layer holds no element for them.

### Setup

| | |
| --- | --- |
| Model | `--model sonnet`; every run reports `claude-sonnet-5-5`; CLI 2.1.337 |
| Runs | three per arm, `--headless`, under the `bench` lock, one arm after the other (A first) |
| Code | hash of `packages/{bridge,live,types,box}/src`: arm A `df2d9a22`, arm B `bff670ad`; after the revert `df2d9a22` again. Task 29 changed the plugin's MCP files and `packages/connect` during the runs, which the tools don't use |
| Sets | this folder's three tasks; UI SDK's benchmark `--framework react-bridge-run` (Base UI and Ark UI through `run`); the cross-screen task `--only agent`; the real apps `--task operate,cross --tools agent` (A1, A2, S1, S2, P1, P2) |
| Raw results | `results/2026-12-06-28-A`, `-28-B` in this folder and in `../agent`, `../cross-screen` and `../real-apps`; sizes in `results/2026-12-06-28-sizes/` |
| Spent | arm A $1.622, arm B $1.433, start-up checks included: **$3.06** of the $4 limit |

### Results

Correct, median calls (each run's calls), then median text read, time, tokens and cost. Calls include `done`.

| Set | Arm A | Arm B |
| --- | --- | --- |
| `line-item` | 1/3, 4 (4, 3, 7), 5.5k, 12 s, 35.7k, $0.046 | 2/3, 4 (4, 3, 4), 1.7k, 12 s, 32.3k, $0.022 |
| `activity-note` | 3/3, 4 (4, 4, 4), 4.4k, 13 s, 32.9k, $0.023 | 3/3, 4 (4, 4, 3), 4.6k, 12 s, 33.1k, $0.022 |
| `shipping-city` | 3/3, 4 (6, 4, 4), 4.6k, 10 s, 33.2k, $0.023 | 3/3, 5 (5, 5, 4), 4.8k, 12 s, 41.1k, $0.027 |
| UI SDK, Base UI (`run`) | 3/3, 2 (2, 2, 2), 1.9k, 9 s, 22.7k, $0.015 | 3/3, 2 (2, 2, 2), 1.9k, 10 s, 22.8k, $0.015 |
| UI SDK, Ark UI (`run`) | 3/3, 2 (2, 2, 2), 1.9k, 10 s, 22.7k, $0.015 | 3/3, 2 (2, 2, 2), 1.9k, 10 s, 22.8k, $0.016 |
| Cross-screen | 3/3, 3 (2, 3, 3), 1.8k, 9 s, 31.6k, $0.017 | 3/3, 3 (3, 3, 3), 1.8k, 10 s, 31.6k, $0.017 |
| Actual A1 | 3/3, 5 (4, 5, 5), 7.6k, 18 s, 60.1k, $0.044 | 3/3, 7 (5, 7, 7), 8.5k, 18 s, 73.6k, $0.051 |
| Actual A2 | 3/3, 3 (3, 5, 3), 3.9k, 10 s, 34.1k, $0.035 | 3/3, 4 (4, 4, 4), 3.2k, 11 s, 41.6k, $0.023 |
| shadcn S1 | 3/3, 4 (4, 4, 4), 5.0k, 15 s, 44.8k, $0.027 | 3/3, 4 (5, 4, 4), 4.9k, 16 s, 45.4k, $0.028 |
| shadcn S2 | 3/3, 3 (3, 4, 3), 6.4k, 13 s, 33.7k, $0.034 | 3/3, 4 (4, 5, 4), 7.2k, 20 s, 51.0k, $0.037 |
| Posters P1 | 3/3, 9 (11, 8, 9), 18.9k, 48 s, 132.7k, $0.087 | 3/3, 11 (11, 9, 11), 19.5k, 53 s, 154.9k, $0.102 |
| Posters P2 | 3/3, 3 (3, 2, 4), 1.4k, 19 s, 31.1k, $0.032 | 3/3, 2 (3, 2, 2), 1.2k, 17 s, 23.0k, $0.013 |

### Wrong-control errors on the new tasks

Read from each run's scripts (`calls.jsonl`) and, for arm B, the saved answers.

- **Arm A: 2 of 9 runs.** In `line-item` runs 2 and 3, the agent took the attachments to be "Remove 1" and "Remove 2" and pressed "Remove 3", the first line item. Run 3 then tried to rebuild that item by retyping its fields. Run 1 was right because it removed the item through the app's action, `act("removeLineItem", "line-2")`, from the live layer's data.
- **Arm B: 1 of 9 runs.** In `line-item` runs 1 and 3, the agent mapped `component` in its `find("Remove")` script and pressed "Remove 4". Run 2 never read the field and pressed "Remove 2", an attachment.
- `activity-note` and `shipping-city` had no wrong-control error in either arm. Every `shipping-city` run first tried `fill("Shipping > City", …)`, which fails in both arms (no place is named Shipping), then read the screen and filled "City 2".

### Size of the first `see_screen`

`JSON.stringify(answer).length`, 1280×900, from `harness/sizes.mjs` (no model). "Labels" counts `(component …)` in arm B's answer.

| Screen | Arm A | Arm B | Change | Labels |
| --- | --- | --- | --- | --- |
| demo / | 2,909 | 2,909 | +0 | 0 |
| demo /invoices | 5,045 | 5,045 | +0 | 0 |
| demo /invoices/1001 | 2,517 | 2,541 | +24 | 1 |
| demo /transactions | 2,249 | 2,249 | +0 | 0 |
| demo /customers | 2,651 | 2,651 | +0 | 0 |
| demo /customers/new | 1,531 | 1,531 | +0 | 0 |
| demo /settings/profile | 1,708 | 1,708 | +0 | 0 |
| demo /settings/notifications | 3,045 | 3,045 | +0 | 0 |
| demo /settings/team | 2,404 | 2,404 | +0 | 0 |
| demo /support | 1,636 | 1,636 | +0 | 0 |
| fixture / | 4,057 | 4,202 | +145 | 6 |
| Actual, Bank of America register (A1) | 4,133 | 4,500 | +367 | 15 |
| Actual, /budget (A2) | 5,556 | 5,867 | +311 | 12 |
| shadcn-admin, /tasks (S1, S2) | 6,349 | 7,115 | +766 | 28 |
| Posters Galore, /#/reviews (P1) | 5,988 | 6,180 | +192 | 9 |
| Posters Galore, /#/ (P2) | 6,918 | 6,378 | −540 | 9 |

All are under the 8,000-character budget. The bridge's size test (`sizes.spec.ts`) read 6,447 with B. Posters' dashboard is smaller with B only because that page listed fewer controls on that load (2,923 → 2,408 characters of controls). The demo gains almost nothing: most of its controls sit in screen components, or in components the live layer doesn't instrument.

### Decision

The brief keeps B only if the new tasks show fewer calls or fewer wrong-control errors beyond run-to-run noise, and nothing else gets worse.

- **Calls on the new tasks:** medians 4, 4, 4 in A against 4, 4, 5 in B. Not fewer.
- **Wrong-control errors:** 2 against 1, in 9 runs each. One run's difference is within noise at three runs per task. B helped only when the agent chose to read the field.
- **Elsewhere:** correctness is 3/3 everywhere in both arms. Calls are higher in B on A1, A2, S2 and P1, and tokens on A1, S2 and P1. The extra calls are the same exploration arm A shows (Actual's date format and draft row, the shape of `data("reviews")` and of `see()`), not the labels, so this reads as noise too. Still, it is not "nothing worse".

**B is reverted completely**: the live method, the bridge's labels, the `component` field, the description word and their tests. `packages/{bridge,live,types,box}/src` hashes to arm A's `df2d9a22` again. The decision is in `specs/agent-ui/decisions.md` (28).
