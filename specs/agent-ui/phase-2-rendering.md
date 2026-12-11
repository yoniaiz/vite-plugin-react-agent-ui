# Phase 2: rendering

Written by task 15 on 2026-12-06.

## Why rendering is out of phase 1

The user decided on 2026-12-06 that phase 1 is about being the best at interactions, which means operating and navigating an app. Their words: "lets just remove the integration right now with note dont delete the code. i dont want flag right now lets just remove this path and have a future planning to add it."

So in phase 1, an app with the plugin line gets only the interaction tools: `run`, `see_screen`, `find`, `see_app`, and `operate`, which can be called but is not listed. Nothing in the plugin, bridge or adapters imports or loads `@agent-ui/render` or `@agent-ui/markup`. Every line of rendering code is still in the repository.

## What exists

### Packages, unchanged and still tested

| Package | What it does | Its tests (still in the default runs) |
| --- | --- | --- |
| `packages/render` | Draws the agent's views. It includes the side panel, the modal, marked-div surfaces and the in-place position, and one frame with title, Keep and Close. It also has the mount transform (`renderMount`: route mount, render-wrap fallback, marked-div rename to `__AgentUISurface`), kept views (`kept.ts`, `hasKept`), the URL guard (`urls.ts`), layout facts, and the app's tokens in the frame. | `src/*.test.ts` in `pnpm test`; `pnpm --filter @agent-ui/render test:browser` (22 tests) |
| `packages/markup` | Reads the agent's JSX and checks it against the vocabulary: unknown component or prop with the nearest real one, values not allowed, missing required props, each at its line and column. | `src/markup.test.ts` in `pnpm test` |
| `packages/box` | Component support in the closed box. `jsx.ts` compiles JSX with sucrase, and views run as small components inside QuickJS. | `src/component.test.tsx` in `pnpm test` |
| `packages/code-reader` | The vocabulary (`vocabulary.ts`), design facts (`design-facts.ts`), real examples (`examples.ts`) and the `see_design` answers (`answers.ts`: `designAnswer`, `searchAnswer`, `detailAnswer`). The map still comes from the same reader. | `src/vocabulary.test.ts` in `pnpm test` |
| `packages/live` | It is still wired, because scripts read data and call actions with it. It also keeps the parts only views used: the transform's registry of the app's data hooks (`live.hooks()`), `subscribe`, and `guard` turning functions into gated actions. Nothing calls `hooks()` in phase 1. | `pnpm --filter @agent-ui/live test:browser` |

The two `packages/render` unit tests for marked divs used to read the demo's `Dashboard.tsx` and `SupportChat.tsx`. They now read verbatim copies kept in `packages/render/test/marked/*.tsx.txt`, because the demo lost its marks (see below).

### Wiring modules, parked whole (not compiled, not imported)

| File | What it did |
| --- | --- |
| `packages/vite-plugin/phase-2/render.ts` | `createHost(vocabulary, table, powers)`: calls `createRenderHost` from `@agent-ui/render` with the component table, the app's hooks, the view powers and the tokens. `core.ts` loaded it lazily as `loadRender`. |
| `packages/vite-plugin/phase-2/components.ts` | `tableEntries(vocabulary, root)` and `packageHooks(root)` build `virtual:agent-ui/components`: every component the app uses that can be imported, and the hooks it imports from packages. `componentsModule` writes the module. |
| `packages/vite-plugin/phase-2/design.ts` | `pageDesign(vocabulary)`: the vocabulary with props stored once, served as `virtual:agent-ui/design`. |
| `packages/bridge/phase-2/render-source.ts` | `setRenderSource`, `hasRender`, `inPlace`, `renderHooks`, `hasKeptViews`, `surfaceLines` (the `see_screen` surfaces list), `loadRenderHost`, `setViewPowers`. |
| `packages/bridge/phase-2/views.ts` | `createViewPowers`: what a view gets as globals: `useData`, `act` (asks the person by whether they just clicked in the view), `sendEvent`, `fetch`, `appStorage`, `useStoredState`, and the app's hooks through `live.guard`. |
| `packages/bridge/phase-2/events.ts` | The event channel: `pushEvent`, `onEvent`, `waitEvent` (queue of 100, `wait_event` timeout 30 s by default, at most 300). |
| `packages/bridge/phase-2/beside.ts` | `besideElement(words)`: the in-place position, after a heading's box or a control. |
| `packages/bridge/phase-2/design-source.ts` | `setDesignSource`, `hasDesign`, `loadDesign`, `DESIGN_POINTER`. |
| `packages/bridge/phase-2/design.ts` | `seeDesign` and `expandDesign`, on the code reader's answers. |

### The rest of the wiring: `phase-2-rendering.patch`

The other wiring sat inside files that phase 1 still uses, so it was cut out of them. `specs/agent-ui/phase-2-rendering.patch` holds it. Run from the repository root, it turns each of the 36 edited files back into its exact pre-task-15 text. This was checked by applying it to a copy. It covers source, READMEs, package.json files, test configs and specs, and the demo. It does not cover `pnpm-lock.yaml` (run `pnpm install`) or the `packages/render` fixture change above.

Here is what the patch puts back, by file:

- **`packages/vite-plugin/src/index.ts`**
  - `agentUI()` returned `[renderMount(), liveTransform(...), main, discovery()]`.
  - Options `include`, `exclude` and `designDoc` went to `createCodeReader` (they only affect the vocabulary).
  - `powers: { network, storage }`, each `"ask" | "allow" | "forbid"` (validated). `experimental: { inPlace }`.
  - Virtual modules `virtual:agent-ui/design` and `virtual:agent-ui/components`, the second resolved against the app's `index.html`.
  - The options module carried `design: boolean` and `render: { hooks, inPlace } | null`. `render` was set when the vocabulary had components.
  - The dev watcher also watched stylesheets and the design doc. It invalidated both modules and sent `agent-ui:design`.
- **`packages/vite-plugin/src/core.ts`** exported `createBridge`, `loadDesign`, `hasKept` (`@agent-ui/render/kept`), `markedSurfaces` (`@agent-ui/render/mount`) and `loadRender`.
- **`packages/vite-plugin/src/runtime.ts`** passed `design` (a loader) and `render: { hooks, inPlace, surfaces: markedSurfaces, kept: hasKept, load(powers) }`. `load` resolves `loadRender()`, the components module and `loadDesign()`, then calls `createHost`. It also listened for `agent-ui:design` → `bridge.setDesign`.
- **`packages/vite-plugin/src/virtual.d.ts`**, `discovery.ts` (the llms.txt lines about showing UI and `see_design`), `README.md` ("The design" section), and `package.json` (`@agent-ui/render`).
- **`packages/bridge/src/index.ts`**
  - `BridgeOptions.design`, `render` and `powers`.
  - `see_design`, `setDesign`, `wait_event` and `onEvent` on the bridge.
  - The tools getter added `see_design` when there is a design and `wait_event` when there is a renderer, and called `runTool(render, live, inPlace)`.
  - `see_screen` added `surfaces`, and its note ended with `DESIGN_POINTER`.
  - Kept views loaded the host at startup.
- **`packages/bridge/src/tools.ts`**: `RENDER_LINES`, `IN_PLACE_LINE`, `renderRun`, `designTool` and `waitEventTool`.
- **`packages/bridge/src/script.ts`**
  - `render`, `replace`, `remove` and `update` in the box, with `VIEW_USAGE`, `surfaceOf`, `viewInput` and `viewFailure`.
  - `views` in the run answer.
- **`packages/bridge/src/gate.ts`**: `passPower`. `app.ts`: the `see_design` pointer in the `see_app` note. `webmcp.ts`: the `see_design` title. `package.json`: `@agent-ui/code-reader`.
- **`packages/types/src/index.ts`**
  - `ViewSurface`, `ViewInput`, `MarkedSurface`, `ViewMessage`, `ViewLayout`, `ViewShown`, `ViewResult`, `ViewChange`, `ViewHost`, `ViewIdentity`, `ViewPowers`, `PowerSetting`, `Powers`, `AgentEvent` and `WaitEventResult`.
  - `RunResult.views`, `ScreenResult.surfaces`, and `"power"` in `ApprovalRequest.do`.
- **`packages/connect`** (since task 56: `packages/vite-plugin/src/connect`, its tests in `packages/vite-plugin/test/connect`, its README text in the plugin README's "Use with your chat library")
  - `AgentUIBridge.wait_event` and `onEvent`, and `pumpEvents` and `eventText` in `index.ts`.
  - The event effects in `ai-sdk.ts` (`useAgentUIChat`), `assistant-ui.tsx` (`useAgentUIEvents`) and `copilotkit.tsx` (`useAgentUITools`).
  - The README's events bullet, and `apps/connect-examples/assistant-ui/main.tsx`'s `useAgentUIEvents(runtime)`.
  - `apps/connect-examples/server/brain.ts` still has its `EVENT_LEAD` reply, unused.
- **`apps/demo`**
  - `Dashboard.tsx` gets `<div data-agent-surface="dashboard" />` back after the second `SimpleGrid`.
  - `SupportChat.tsx` gets `<Message.TextContent>{message.text}<div data-agent-surface={`message ${message.id}`} /></Message.TextContent>` back in place of `<Message.TextContent text={message.text} />`. chatscope's `Message` keeps one content child, so the div goes inside the text content.
- **Tests and configs**
  - Tool-name lists in the plugin, connect and both benchmarks.
  - The `testIgnore`/`exclude` lines for `phase-2/` folders.
  - Three `test.skip`s.
  - The full `apps/demo/e2e/agent-live.spec.ts`.

### Rendering tests, parked

They are not deleted. The default runs skip them, and each skip has a one-line note that points here.

- **`apps/demo/e2e/phase-2/`**
  - `agent-render.spec.ts` and `agent-surfaces.spec.ts`, moved whole.
  - `agent-live.spec.ts`, a full copy of the original. The copy in `e2e/` keeps only its interaction tests: data, script totals, secret and hidden marks, and instrumentation.
  - `agent-surfaces` needs the demo's marked divs back.
  - Ignored by `testIgnore: "**/phase-2/**"` in `playwright.config.ts` and excluded from `tsconfig.json`.
- **`packages/vite-plugin/test/specs/phase-2/`**: `design.spec.ts` and `surfaces.spec.ts` (fixture `packages/vite-plugin/fixtures/surfaces`). They are ignored in every project of the plugin's Playwright config and excluded from its tsconfig.
- **`test.skip`**
  - plugin `app-map.spec.ts` "updates see the design when a component's props are edited…"
  - plugin `install.spec.ts` "the renderer loads and draws in dev and in a production build" (the render half of the old `works`)
  - connect `adapters.spec.ts` "an event from a rendered view is pushed to the agent"
- **Paths in the moved files** were deepened by one level (`..` → `../..`) so they can run from where they are.
- **The real-apps runner** (`benchmarks/real-apps`) still defines the render tasks A3, S3 and P3. With `--tools agent --task render` they now fail by design. Its default `--task operate,cross` is unaffected.

## What 10b2 found (the starting point)

Render was 0 of 9 on the real apps (`reports/10b2.md`):

| App | Task | Result |
| --- | --- | --- |
| Actual Budget | A3 | 0/3, nothing renders |
| shadcn-admin | S3 | 0/3, no render mount |
| Posters Galore | P3 | 0/3: the view appeared in 2 runs, then the panel covered the app's filter button |

An unscored diagnostic showed that the Posters view follows the data and that its button triggers the app's action.

### Fixes needed before rendering can be judged

1. **Nothing renders on Actual** (`packages/render`).
   - Every `render` and `replace` answered "The view did not finish rendering within 15000 ms."
   - `FinancesApp.tsx` renders several sibling `<Routes>`, and `activeMount()` takes the first registered route mount, which likely never draws. This was not traced.
2. **No mount on shadcn-admin** (`packages/render/src/transform.ts`).
   - `main.tsx` uses `import ReactDOM from 'react-dom/client'`, then `ReactDOM.createRoot(el).render(...)`.
   - `hasRootImport` sees only named and namespace imports, so the render-wrap fallback is never placed.
   - There is no route mount for TanStack Router (07r's known limit).
3. **Vocabulary entries the renderer can't show.**
   - `@mui/material/Button` and the app's `FullNameField` answer "is in the app's vocabulary but was not handed to the renderer". The component table is built by `tableEntries` (now `packages/vite-plugin/phase-2/components.ts`). The cause was not traced.
   - A shared name (`Button`) first pointed the checker at another app's Button.
4. **A package component lost its translations in the panel.**
   - React-admin's `AcceptButton` showed `RESOURCES.REVIEWS.ACTION.ACCEPT`, while react-admin's data hooks worked in the same view.
   - Not traced.
5. **A view does not always refresh after its own action** (10b2, found outside scope). After `useUpdate` from a view, `db` changed at once, but the view's list still showed the old row 3 s later.

10b2's fixes 5–7 (`see()` listing only what is in view, case-only ambiguity, `49.90` vs `49.9`, "Select all" row checkboxes, `data()` on react-admin lists, `/schedules` twice in Actual's map) are interaction work and stay in phase 1.

### The panel overlay problem (needs the user's decision)

The side panel overlays the right 420 px of the page. The user accepted the overlay on 2026-12-05.

- On Posters Galore it covers react-admin's "Add filter" and bulk "Accept", so the app and the view can't be used together.
- To filter, a person has to close the panel, and then the view is gone.
- That alone decided P3.

The options to put to the user:

- **Push the page** (resize the app's root to leave room).
- **A collapsible or narrower panel.**
- **Prefer a marked surface or the modal** when the panel would cover controls the task needs. This is an untested idea.

## Steps to wire it back

1. Move the parked modules back: `packages/vite-plugin/phase-2/*.ts` → `packages/vite-plugin/src/`, and `packages/bridge/phase-2/*.ts` → `packages/bridge/src/`.
2. From the repository root: `patch -p1 < specs/agent-ui/phase-2-rendering.patch`.
   - This restores the 36 files, including the demo's marked divs, the tool lists in tests, and the full `apps/demo/e2e/agent-live.spec.ts`.
   - Then delete `apps/demo/e2e/phase-2/agent-live.spec.ts`, which duplicates that file.
   - Either move the other `phase-2/` specs back and undo their one-level path change, or leave them where they are. The restored configs no longer ignore those folders.
3. `pnpm install` (the plugin depends on `@agent-ui/render` again, and the bridge on `@agent-ui/code-reader`).
4. Optional: point `packages/render/src/transform.test.ts` back at the demo files, and delete `packages/render/test/marked/`.
5. Run the verify commands in `tasks/15-unwire-rendering.md`. Expect the 10b2 state: green suites with rendering in them, and render 0/9 on the real apps.
6. Then do fixes 1–5 above, put the panel decision to the user, and rerun A3, S3 and P3 at three runs each (about $1.20).

The interaction code has moved on since this patch was made. If a hunk no longer applies, the list above says what it did, so the hunk can be rewritten by hand.

## Board

Issues 06 (the `see_design` tool), 07, 08 (its rendered-view parts) and 09 are phase 2. The rows for 06b, 07a, 07r, 07, 08b and 09 stay `done (verified)` for the code that exists, with "phase 2: unwired by 15" noted on the board.

## What phase 1 saves

Measured on the demo app before and after task 15, in the dev server:

- **The tool list** shrank from 6 tools to 4, and from 9,770 to 6,004 characters of JSON (−3,766). That is about 940 fewer tokens in every prompt. The `run` description alone went from 5,988 to 3,797 characters.
- **`see_screen`** is 61 characters shorter on every screen (the `see_design` pointer). On `/` and `/support` it also no longer carries `surfaces` (−189 and −193 in all). Controls, data and actions are identical on all 10 screens.
- **The pre-bundled runtime's startup chunk** (`core.js`) went from about 10.0 KB to 5.4 KB gzip. The renderer, the markup parser and the design chunks are no longer built. Without QuickJS, the whole bundle is about 252 KB → 216 KB gzip, unminified.
