# Agent readiness: which checker, and what it finds on the real apps

> **Superseded by task 12 (2026-12-06).** axe-core and oxlint are removed. The page check is now the bridge's own reader, reporting the controls it finds with no accessible name, plus the same hidden-icon rule run directly. There is no code check. The findings before and after on the three real apps and the demo, and why oxlint went too, are in `optimization-results.md` under "Agent readiness without axe-core and oxlint". The rest of this file is 10f-b's record.

Written 2026-12-06 for task 10f-b. The plugin tells the developer where the app's accessibility gaps stop agents, and screen-reader users too, with the exact fix. The goal is to push apps toward accessibility instead of papering over the gaps.

## The choice

Both standard tools were run on the same apps before choosing.

| | axe-core 4.14.1 (in the page) | jsx-a11y rules on JSX (static) |
| --- | --- | --- |
| Posters Galore (react-admin, MUI) | 25 unnamed row checkboxes on each list, unnamed category images, an `aria-label=""` menu button | 0 findings |
| Actual Budget | unnamed title-bar buttons, an unlabelled input in the new-transaction row | 9 findings (3 `onClick` on a `div` or `span`, 2 controls with no text, 1 label not tied to a field) |
| shadcn-admin | not run | 1 finding |
| Demo | 3 library buttons with only an icon | 0 findings |

What decided it:

- **Names are computed the same way the bridge computes them.** axe computes accessible names with the accname algorithm, which the bridge also follows through `dom-accessibility-api`. A control axe calls unnamed is one the agent cannot address. A static rule can only guess, because most controls in these apps are drawn by library components (MUI, Mantine, react-aria) that the linter cannot see into.
- **Click handlers are invisible in the page.** axe cannot see listeners, so a `div` with `onClick` and no role is only findable in the source. That is the one category the static check adds.
- **Static check: oxlint, not ESLint with eslint-plugin-jsx-a11y.**
  - The ESLint route needs `@typescript-eslint/parser` for TSX and a config.
  - eslint-plugin-jsx-a11y 6.10.2 declares `eslint` up to `^9`, and pnpm warned against ESLint 10.
  - oxlint 1.96 (MIT) ships the same jsx-a11y rules, parses TSX natively, gives line and column in its JSON output, and ran over Actual's `src` in well under a second.
- **Hidden icons: one rule added to axe.** No rule in either tool covers icons hidden from the accessibility tree that carry meaning. A small rule was added through axe's own `configure` API, so it runs and reports like the others. It flags a visible `aria-hidden` SVG when nothing around it says what it means: no text, no name, no control in the same cell, list item or nearby group.
- **License: axe-core is MPL-2.0.** That is file-level copyleft. Using it unmodified as a dependency is fine, but it belongs with the user's license decision. It costs 183 KB gzip and loads only in the dev server.

Rules used:

- **axe** (name and label rules only, not contrast or landmarks):
  - `button-name`, `input-button-name`, `aria-command-name`, `link-name`
  - `image-alt`, `role-img-alt`, `svg-img-alt`
  - `label`, `select-name`, `aria-input-field-name`, `aria-toggle-field-name`
  - the added `agent-hidden-icon`
- **oxlint:**
  - `no-static-element-interactions` (clickable with no role)
  - `control-has-associated-label`, `anchor-has-content`, `alt-text` (no name)
  - `label-has-associated-control` (unlabelled field)

## How it reaches the developer

- **Dev console.** Each screen is checked once, after the page has been quiet for 1.5 s, and each dialog once when it opens. Each check prints one collapsed console group: `[agent-ui] agent readiness on /reviews: 50 gaps that agents and screen-reader users can't get past`. Inside, items are grouped by kind, and each has the element, nearby text to find it, the source location and the fix. A clean screen prints nothing.
- **Source location.** A code-check item has its exact `file:line:column`. A page item gets a location from the code reader: if exactly one unlabelled control of the same kind is on that screen (or its layouts) in the code, that control's location. Otherwise it gets the screen's component and file, such as `ReviewList (src/reviews/ReviewList.tsx:41:20)`.
- **Fix.** The fix names the attribute and suggests the words. The words come from the icon's name (MUI's `data-testid="DeleteIcon"` or lucide's `lucide-trash` class gives `aria-label="Delete"`), from `title`, `placeholder` or `name` (`name="discount_code"` gives `aria-label="Discount code"`), or from the column header. When none of those exists, the fix shows `…`.
- **`vite build`.** The build ends with a short summary: the code check's count and three examples, plus what the last dev run saw in the page (each dev report is saved to `node_modules/.vite/agent-ui/readiness-seen.json`).
- **Data for the bridge.** `virtual:agent-ui/readiness` exports `{ report(), reports() }` in dev. `report()` checks the current screen now and returns `{ screen, url, checkedAt, entries }`. A later bridge task can hand this to the agent as an agent-readiness answer, the same way the app map is handed in. In a build the module is `null`.
- **Off switch.** `agentUI({ readiness: false })`. A production build contains nothing of the checker; the test checks the output for axe and for the rule's name.

## Results

### Demo app (`apps/demo`, all 10 screens)

3 gaps, all inside library components, none in the demo's own code (`apps/demo/e2e/agent-readiness.spec.ts`):

- `/transactions`: 2 Mantine buttons with only an icon and no name (`<button class="mantine-focus-auto …">`).
- `/support`: the chat kit's send button (`<button class="cs-button cs-button--send">`).

One false positive was found and fixed on the way: the hidden-icon rule first flagged Mantine's number-input stepper chevrons on `/invoices/1001`. Those are deliberately hidden copies of the field's own arrow keys. Icons inside a button or link, or grouped with a form control, are now left to the name rules.

### Posters Galore (react-admin, MUI)

Plugin line added and removed by the real-apps runner's own `addPlugin`; the clone was clean before and after. Code check: 0.

| Screen | Gaps | What |
| --- | --- | --- |
| `/reviews` | 50 | 25 row checkboxes with no label; 25 star ratings hidden from the accessibility tree |
| `/customers` | 50 | 25 row checkboxes; 25 newsletter yes/no icons hidden |
| `/orders` | 20 | 20 row checkboxes |
| `/invoices` | 25 | 25 row checkboxes |
| `/categories` | 13 | 13 category images (`role="img"`) with no name |
| `/`, `/products`, `/products/:id`, `/customers/:id`, `/segments` | 0 | |

Examples as reported:

- `<input type="checkbox" class="PrivateSwitchBase-input …">` near "12/6/2026 Etha VonRueden Green Birds…" (ReviewList, src/reviews/ReviewList.tsx:41:20). Fix: `add aria-label="…", or a <label htmlFor> that points at the field`.
- `<span class="MuiBox-root …">` ×2 near the same row. Fix: `add role="img" and aria-label="…" that says what the icons mean (they are Stars ×2) to the element that holds them, or text beside them`. This is 10b1's P1 case: the rating is invisible to an agent.
- `<div role="img" class="MuiCardMedia-root …">` near "Animals" (CategoryList, src/categories/CategoryList.tsx:33:22). Fix: `add aria-label="…"`.

The row checkboxes come from react-admin's `Datagrid`, so the fix belongs in the library or in a `rowClick`/`bulkActionButtons` setting, not in the app's own JSX. That is why the static check sees none of them.

### Actual Budget

Plugin line added and removed the same way; clean before and after. Code check: 6 with the rules above (3 clickable `div`/`span`, 2 controls with no text in `NetWorthGraph.tsx`, 1 label not tied to its field in `TransactionTableColumnsModal.tsx`).

| Where | Gaps | What |
| --- | --- | --- |
| `/budget` | 13 | title-bar and budget-month buttons with only an icon (`<button id="react-aria…" class="css-70zz4x">`, BudgetTitlebar, src/components/Titlebar.tsx) |
| `/reports` | 2 | icon buttons from the app's own `Button` (../component-library/src/Button.tsx:199:3) |
| `/accounts` after "Add new" | 1 | the new transaction's input with no label (`<input class="css-1gjgvsd">`) |
| `/accounts`, `/schedules`, `/settings/payees`, `/settings/rules`, `/settings/general` | 0 | |
| `/settings/rules` > the "Add new rule" dialog | 0 | see the miss below |

**A miss worth knowing.** In the rule dialog, the second payee field has `aria-labelledby="downshift-1-label"`, but no element has that id. Its placeholder is "nothing". axe follows the accname rule and falls back to the placeholder, so to axe the field is named "nothing" and passes. 10b1's agent hit exactly this field ("Modal dialog > field"). A broken `aria-labelledby` reference is a gap the checker should report; axe's `aria-valid-attr-value` rule would flag it, but it also checks every other ARIA attribute, which is more than this report wants. Left as a follow-up.

## Verification

- `packages/vite-plugin/test/specs/readiness.spec.ts`, on the fixture `packages/vite-plugin/fixtures/readiness`:
  - In dev, the exact entries for each screen and for an opened dialog, with locations and fixes.
  - One console group per screen and dialog, not again on return.
  - The build summary, with nothing of the checker in the output.
  - `readiness: false` in dev and in a build.
- `apps/demo/e2e/agent-readiness.spec.ts`: the demo is nearly clean, with no code findings and at most 3 page findings.
- The real-app runs used a probe script in the scratchpad that imports `benchmarks/real-apps/apps.mjs`. They were run under the `bench` lock and are not part of the repository.
