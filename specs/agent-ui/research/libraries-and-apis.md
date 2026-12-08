# Libraries and platform APIs for interactions

Task 17, written 2026-12-06. This looks for libraries, Vite or React plugins, and browser APIs we don't use yet that would clearly improve interactions. Interactions means reading the page, finding controls, acting, waiting, navigating, reading code and exposing tools. Phase 1 is interactions only, and the user's rule is no redundant dependencies. So every candidate below names what it replaces or improves in our code, and how to measure that. Task 12 tests the five marked **test in 12**.

## How this was checked

Every claim was read from source or official docs on 2026-12-06, at these pins:

- Browser automation
  - Playwright `2cfa0bc` (2026-12-04) and playwright-core 1.65.2
  - Playwright MCP `1c32920`
  - Chrome DevTools MCP 1.15.0 `dff6128`
  - browser-use 1.0.11 `30dffbb` and 0.13.14
  - Stagehand v4 `e9c01b3`
- Testing and input libraries
  - user-event 14.6.14 `b2f1967`
  - dom-testing-library `6049cc0`
  - dom-accessibility-api 0.7.1
  - aria-query 5.3.2
  - Cypress `a76ef07`
- React and routers
  - React `1b7f0e2` (19.2.3 in the workspace)
  - React Router `8413425` (react-router 8.5.3)
  - TanStack Router `b8fbe03` (router-core 1.171.x)
- Build tools
  - vite 8.4.1 and rolldown 1.3.4
  - @vitejs/plugin-react 6.3.1
  - oxc-parser 0.161.0
  - TypeScript 5.9.3, 7.0.2 and 7.1.1-rc
- WebMCP and MCP
  - WebMCP spec `6e0eaa0` (2026-12-04)
  - Chrome status for WebMCP (updated 2026-11-25)
  - MCP TypeScript SDK `5ee54ee`
- Browser support data
  - MDN browser-compat-data 8.1.12 (2026-12-03)
  - web-features 3.49.0

### Measurements

All of these were taken in the scratchpad, never in the workspace:

- Bundle sizes: esbuild 0.28.2, minified, gzip -9.
- Name comparisons: headless Chrome 158 through playwright-core.
- Parse and TypeScript timings: on Node 24.13.1, over shadcn-admin's `src` (224 files) and Actual's `TransactionsTable.tsx`.

Two claims the top picks depend on were checked again in the workspace's `node_modules`:

- user-event imports only `getConfig` from `@testing-library/dom`.
- `@tanstack/router-core` 1.171.39 sets `self.__TSR_ROUTER__ = this` in `router.js`.

## What we use now

| Area | Code | How |
| --- | --- | --- |
| Reading the page | `bridge/src/reader.ts` `readControls`, `nameOf`, `isShown` | `querySelectorAll("*")`. `dom-accessibility-api` gives `getRole`, `computeAccessibleName` and `computeAccessibleDescription`. `checkVisibility({ visibilityProperty })`. `aria-hidden` and `inert` closest checks. The modal is found from `aria-modal` and siblings that are hidden or inert. |
| Naming unnamed controls | `bridge/src/naming.ts` `inferName` | Tried in order: column header, placeholder, preceding text, then `live.propsAt`. |
| Acting | `bridge/src/driver.ts` `click`, `key`, `fill`, `choose` | `@testing-library/user-event` `setup({ delay: null, pointerEventsCheck: 0 })`, which pulls in `@testing-library/dom`. Nothing is checked before acting. A step is verified by re-reading the value. |
| Waiting | `driver.ts` `settle` | Two `requestAnimationFrame`s. Then a `MutationObserver` quiet window (30 ms quiet, 800 ms cap). Then running `document.getAnimations()`, up to 600 ms. |
| Navigating | `bridge/src/navigate.ts` `navigate` | Native `History.prototype.pushState` with a router-shaped state, then `popstate`. Then a `MutationObserver` waits up to 10 s for the screen's expected words. |
| Reading code | `code-reader/src/program.ts`, `live/src/transform.ts` | A `ts.Program` kept alive with the checker; `ts.createSourceFile` plus `magic-string` in the live transform. |
| Exposing tools | `bridge/src/webmcp.ts`, `bridge/src/tools.ts`, `packages/connect` | `document.modelContext.registerTool` with hand-written JSON Schema, and hand validation in `runner.ts` `checkStep` and `script.ts` `checkInput`. The `window.agentUI` API, the AI SDK, assistant-ui and CopilotKit adapters, and the skill. |

### Known weaknesses this was checked against

From reports 10b2, 13, 14 and `optimization-ideas.md`:

- The engine chunk is 61 KB gzip, mostly user-event and `@testing-library/dom`.
- `operate` takes about 2 s on the benchmark task.
- Div grids have unnamed controls.
- Mantine switch names carry their description.
- A browser agent with only the meta pointer never finds the tools; only the skill makes it use them (0/2 against 3/3, 11).
- `go` is a POP rather than a PUSH (05b).
- The map is matched to the page by text only ("Check the map against the live page", 05a).

## 1. Reading the page

### Playwright's role and name code (`packages/injected/src/roleUtils.ts`, Apache-2.0)

Playwright has its own implementation of the accessible-name rules. It caches role, name, hidden state, style and pseudo-content for a whole pass (`beginAriaCaches` / `endAriaCaches`), and reads `ariaLabelledByElements` before IDREFs.

**Compared with Chrome's real name** (flag `--enable-blink-features=ComputedAccessibilityInfo`) on a 12-case page, Playwright matched 11 and dom-accessibility-api 7:

| Case | Playwright | dom-accessibility-api |
| --- | --- | --- |
| Text inside a shadow root | right | `""` |
| `ariaLabelledByElements` set from JS | right | wrong |
| `::before` content | right | missing |
| `placeholder` used as the name | right | `""` |
| `ElementInternals` role | missed | missed |

No page script can read an `ElementInternals` role.

**Other facts:**

- **Speed** on a 7,613-element page:

  | Pass | Time |
  | --- | --- |
  | dom-accessibility-api, role + name + description | 30 ms |
  | Playwright, caches on | 30 ms |
  | Playwright, caches off | 74 ms |

- **Size:**

  | Code | Gzip |
  | --- | --- |
  | `roleUtils` with `domUtils` and `cssTokenizer` | 9.2 KB |
  | dom-accessibility-api | 4.8 KB |
  | Net change | +4.4 KB |

- **Maintenance:** dom-accessibility-api 0.7.1 (2025-11-27) has had only CI and publishing commits since 2024-07. It has 75 open issues, among them #768 (shadow DOM text ignored), #1011 (performance) and #1060 (switch to `checkVisibility`). Playwright's file changed 24 times in 2026, so we would copy it at a pinned commit and keep a NOTICE.

**Assessment:**

- **Replaces:** `dom-accessibility-api` in `reader.ts` `roleOf`, `nameOf` and `descriptionOf`, and in `naming.ts`.
- **Gain:** names in shadow DOM, names set by JS references, pseudo-element text and placeholders. Same speed.
- **npm packages:** `aria-snapshot@0.2.0` has one maintainer and no ai mode. `playwright-injected@1.59.1` is labelled MIT but the code is Apache-2.0, and it is behind the current release. Neither is fit to use.
- **Sources:** https://github.com/microsoft/playwright/tree/2cfa0bc6777a4b385a39d02c398738c850f03602/packages/injected/src ; https://github.com/eps1lon/dom-accessibility-api/issues

### Playwright's ai snapshot (`page.ariaSnapshot({ mode: "ai" })`)

This is what Playwright MCP shows the model: YAML lines such as `- role "name" [checked] [ref=e3] [cursor=pointer]`.

- **What goes in:** elements visible to assistive technology *or* to the eye. Refs are given only to elements with a visible box and `pointer-events` not `none`.
- **Compression:** one distiller pass merges text and removes names that only repeat their content.
- **No inert or modal hiding:** it was added in PR #43211 and reverted in PR #43850 (2026-11-02). Ours goes further there.
- **Cost:** the snapshot, distiller and YAML are 14.2 KB gzip. A 400-row div grid gave 170,804 characters, about 427 per row.

**Assessment:**

- **Would replace:** our `see_screen` text format (`screen.ts`).
- **Gain:** unknown. It is the most mature format around and the one models see most, but it lists every node. Ours lists controls with targets, and 14 brought every real-app screen down to 4.0–7.7k characters.
- **Measurement:** an A/B on the benchmark: tokens, calls and correct answers. Ranked 9, because 14 already fixed the size and the format has to carry our targets.
- **Source:** https://github.com/microsoft/playwright/blob/2cfa0bc6777a4b385a39d02c398738c850f03602/packages/injected/src/ariaSnapshot.ts

### Browser-native names: `computedRole` / `computedName` (AOM)

- **Status:** Chrome has them behind the experimental runtime flag `ComputedAccessibilityInfo`. They are missing by default in Chrome 158, and MDN has no entry.
- **Elsewhere:** WebDriver's `Get Computed Role` / `Get Computed Label` is for tests only. AOM phase 4 was abandoned.
- **Verdict:** there is no in-page standard for the browser's own name today. Not a candidate, but useful as the reference when checking names in task 12.
- **Sources:** https://w3c.github.io/webdriver/#get-computed-role ; https://github.com/WICG/aom/blob/e10ea06/caniuse.md

### `checkVisibility` options

- **Support:** `opacityProperty`, `visibilityProperty` and `contentVisibilityAuto` are in Chrome 121, Firefox 122 and Safari 17.4, Baseline widely available since 2026-09-05.
- **What browser-use found:** its 1.0.11 `ax.py` filters text with `checkOpacity` because the accessibility tree keeps `opacity: 0` "success" banners.

**Assessment:**

- **Improves:** `reader.ts` `isShown`. Add `opacityProperty: true`.
- **Gain:** fewer invisible controls and texts in answers.
- **Risk:** fade-in elements read at opacity 0 for one frame. `settle` already waits for running animations.
- **Do not add:** `contentVisibilityAuto` would drop off-screen rows that are still real.
- **Measurement:** a fixture with an `opacity: 0` control (left out after the change). Bridge browser tests stay green.
- **Source:** https://developer.mozilla.org/en-US/docs/Web/API/Element/checkVisibility

### Rejected for reading

- **`aria-query` 5.3.2:** last published 2024-09. Its role tables duplicate `getRole`.
- **IntersectionObserver v2** (`trackVisibility`): Chrome only and experimental. It is asynchronous with a minimum 100 ms delay, which doesn't fit a synchronous read.
- **browser-use 1.0 and Stagehand v4:** both now build on CDP (`Accessibility.getFullAXTree`, `DOMSnapshot`), which we don't have. Their in-page heuristics are `cursor: pointer`, opacity and hit-testing, and Playwright's code already has the first and the last.
- **page-agent 1.12.4:** its event-listener detection doesn't see React handlers, which sit on the root.
- **`@mozilla/readability`, `dom-to-semantic-markdown`:** they extract articles, not controls.
- **`bippy`, `react-grab`:** they read React internals, which the project forbids (08a).

### A finding that changes an existing idea

A full role, name and visibility pass on 7,613 elements takes about 30 ms. So the roughly 2 s of `operate` is not the name pass. It is settle waits and repeated reveal tries.

The optimization idea "read the page once per step and reuse it" should first profile one `operate` call with `performance.mark` around each phase. A cache would win little.

## 2. Acting and waiting

### Remove `@testing-library/dom` from the bundle with an alias to a `getConfig` stub

user-event imports exactly one thing from `@testing-library/dom`: `getConfig`, used for `asyncWrapper`, `eventWrapper` and `getElementError`. This was checked in the workspace's `node_modules`. The bridge imports nothing else from it.

| Bundle | Minified | Gzip |
| --- | --- | --- |
| user-event + `@testing-library/dom` 10.4.2 | 246.5 KB | 56.6 KB |
| user-event + a 3-line `getConfig` stub | 61.7 KB | 18.9 KB |
| `@testing-library/dom` `fireEvent` alone | 184.8 KB | 38.1 KB |

Most of `@testing-library/dom`'s weight is aria-query, pretty-format and a second copy of dom-accessibility-api.

**Assessment:**

- **Replaces:** the runtime dependency on `@testing-library/dom` in `bridge/package.json`. The stub is aliased in the plugin's pre-bundle of `core.ts` (10f-b).
- **Gain:** about −38 KB of the 61 KB engine chunk, with the same behavior.
- **Risk:** user-event could start using more of `@testing-library/dom`. A size test and the existing browser tests would catch it.
- **Maintenance:** user-event is active, MIT: 14.6.3–14.6.14 shipped between 2026-08 and 2026-12. No v15 is planned.
- **Writing our own input sequence instead:** saves another ~17 KB but loses user-event's default-action emulation: focus, selection, label clicks, Enter-submit, `beforeinput`/`input`, and the React value-tracker setter. Not worth it.
- **Sources:** https://github.com/testing-library/user-event/blob/b2f1967/src/setup/wrapAsync.ts ; https://github.com/testing-library/user-event/blob/b2f1967/src/event/wrapEvent.ts ; https://github.com/testing-library/user-event/blob/b2f1967/src/utility/selectOptions.ts

### Actionability and hit-target check before acting

Playwright's in-page checks are plain DOM (`injectedScript.ts`):

| Check | How |
| --- | --- |
| visible | `checkVisibility` plus a non-empty box |
| stable | same bounding box on consecutive frames; 1 frame on Chromium and Firefox |
| enabled | native or ARIA disabled on any ancestor |
| not inert | no `[inert]` ancestor |
| editable | not disabled and not readonly |
| receives events (`expectHitTarget`) | `elementsFromPoint` at the click point, per shadow root; the hit must be the target or inside it, otherwise it names what covers it, e.g. the dialog's subtree |

The server side retries with a backoff of `[0, 20, 100, 100, 500]` ms. It tries `scrollIntoView` with `undefined`, `end`, `center`, `start` in turn, to get out from under sticky headers.

Two in-page precedents exist. Cypress, also in-page, does the same (`actionability.ts`), and so does Playwright's own WebView input backend (`webViewInput.ts`, 2 KB gzip).

**Our gap:**

- user-event dispatches straight to the element, and `pointerEventsCheck: 0` turns off even its CSS check.
- So a click on a control under a backdrop, toast or sticky header "succeeds".
- Only the value re-read catches it, and only for value steps, not for presses.

**Assessment:**

- **Improves:** `driver.ts` `click` and `pointTarget`. About 40 lines, ~1 KB.
  - Scroll into view at center.
  - Check visibility, disabled and inert.
  - Compare the box over one frame.
  - Hit-test the center. If something covers it, retry once with `start` and then `end`, then fail with "covered by <name of what covers it>".
- **Gain:** correct failures with a reason the model can act on, instead of a press that did nothing.
- **Risk:** a false "covered" on `pointer-events: none` wrappers. Playwright avoids it because a hit on a descendant counts.
- **Sources:** https://github.com/microsoft/playwright/blob/2cfa0bc/packages/injected/src/injectedScript.ts#L1037 ; https://github.com/microsoft/playwright/blob/2cfa0bc/packages/playwright-core/src/server/dom.ts#L331 ; https://github.com/cypress-io/cypress/blob/a76ef07/packages/driver/src/cy/actionability.ts#L197

### Settle signals

| API | Chrome | Firefox | Safari | Use |
| --- | --- | --- | --- | --- |
| `document.getAnimations()` | 84 | 75 | 14 | already used |
| `document.fonts.ready` | 35 | 41 | 10 | small add |
| `document.activeViewTransition` | 142 | 147 | 26.2 | small add |
| `scheduler.yield` / `postTask` | 129 / 94 | 142 | no | reject |
| `requestIdleCallback` | 47 | 55 | Technology Preview only | reject |
| Long Animation Frames | 123 | no | no | reject |
| `scrollend` | 114 | 109 | 26.2 | after `scrollIntoView` with smooth scrolling |

How other tools wait:

- Testing Library's `waitFor` polls every 50 ms alongside a `MutationObserver`.
- Playwright's `networkidle` uses the protocol: no requests for 500 ms.
- Our two frames, quiet window and animations already cover the same ground.

**What to add to `settle`:**

- Await `document.activeViewTransition?.finished` and `document.fonts.ready`.
- Why: React Router calls `startViewTransition` for `viewTransition` links (`components.tsx` L492), and those can outlast the 600 ms animation cap.

**Assessment:**

- **Measurement:** a fixture with a 1 s view transition: the step after it reads the new screen. Median `settle` time per step in `operate.spec.ts` does not rise.

**Rejected:**

- Wrapping `fetch` to wait for requests: it changes a page global. `navigate` already waits for the screen's words. Reconsider only if a test shows data landing after the 800 ms cap.
- React's `act`: it throws in production builds and reroutes all scheduling in dev.

**Sources:** BCD 8.1.12, https://github.com/mdn/browser-compat-data ; https://github.com/testing-library/dom-testing-library/blob/6049cc0/src/wait-for.js#L22 ; https://github.com/remix-run/react-router/blob/8413425/packages/react-router/lib/components.tsx#L492 ; https://github.com/facebook/react/blob/1b7f0e2/packages/react/src/ReactAct.js#L210

### `user.paste` for long values

Already in `optimization-ideas.md` (02). user-event's `paste` sends one `paste` and one `input` (`insertFromPaste`).

- **Gain:** speed on long free text.
- **Risk:** it skips per-key handlers.
- **Measurement:** fill time for a 500-character textarea, and the value saved.

Nothing new here beyond confirming how it works: https://github.com/testing-library/user-event/blob/b2f1967/src/clipboard/paste.ts

### Rejected for acting

- **`@vitest/browser` userEvent:** its Playwright and WebdriverIO providers drive from outside the page, and its preview provider *is* user-event.
- **Invoker commands (`commandfor`) and `showPopover`:** clicking the button already triggers them, so nothing to change.
- **`dialog.requestClose`:** native `<dialog>` only. Pressing the app's Close button is what a person does.
- **`ariaNotify`:** it announces to screen readers, which is not acting.

## 3. Navigation

### The Navigation API

- **Support:** Chrome 102, Firefox 147, Safari 26.2. Baseline since 2026-01-13.
- **Routers:** neither React Router nor TanStack Router calls `window.navigation` or `intercept`. This was checked by searching both repos at the pins.
- **Why it can't replace our `go`:**
  - With nobody intercepting, `navigation.navigate()` to another path is a full document load.
  - Intercepting it ourselves leaves `history.state` empty, and the router hears nothing.
  - `history.pushState` already fires `navigate` and `navigatesuccess` at once, so they say nothing about the new screen rendering.
- **Verdict:** rejected, no gain over pushState plus `popstate`.
- **Source:** https://html.spec.whatwg.org/multipage/nav-history-apis.html

### The router's own navigate when its global exists

- **TanStack Router:** every browser router sets `self.__TSR_ROUTER__ = this` (`router.ts` L1228; confirmed in the workspace's 1.171.39).
  - `__TSR_ROUTER__.navigate({ href })` is a real PUSH.
  - `subscribe("onResolved")` signals arrival.
  - It also explains a cost noted in 05b: TanStack patches the instance's `pushState`, and our call to the prototype's bypasses it, so our `popstate` reads as FORWARD.
- **React Router:** sets `window.__reactRouterDataRouter` only in framework mode (`HydratedRouter`). Library mode exposes only `__reactRouterVersion`, so it keeps pushState plus `popstate`.

**Assessment:**

- **Improves:** `navigate.ts` `navigate`. Use the router's global when it is present and fall back to the current path. This is runtime only, so it keeps decision 05b's "no build-time capture".
- **Gain:** a real PUSH on TanStack and on React Router framework mode, so scroll restoration and `useNavigationType` behave as for a person, and arrival is known exactly.
- **Risk:** the globals are not documented API.
- **Measurement:** the plugin's router fixtures. `useNavigationType()` reads PUSH after `go`, scroll lands at the top, and back returns to the previous screen.
- **Sources:** https://github.com/TanStack/router/blob/b8fbe03/packages/router-core/src/router.ts#L1228 ; https://github.com/TanStack/router/blob/b8fbe03/packages/history/src/index.ts#L583 ; https://github.com/remix-run/react-router/blob/8413425/packages/react-router/lib/dom-export/hydrated-router.tsx#L247

## 4. Reading code

### What Vite 8 already ships

- **vite 8.4.1 exports:** `parse`, `parseSync`, `Visitor`, `transformWithOxc` and the ESTree types. `parseAst` is deprecated.
- **`this.parse` in hooks:** calls Rolldown's oxc parser (TSX needs `{ lang: "tsx" }`).
- **`rolldown/experimental` exports:** the oxc `ResolverFactory` and `resolveTsconfig`.
- **The AST:** ESTree / TS-ESTree with JSX, offsets, comments and an import/export record.

**Parse timings**, warm, with the AST built in JS:

| Parser | 131 KB file | 224 files |
| --- | --- | --- |
| `ts.createSourceFile` | 3.9 ms | 17.4 ms |
| Rolldown `parseSync` | 6.5 ms | 26.1 ms |
| `oxc-parser` | 5.8 ms | 25.8 ms |
| `oxc-parser` raw transfer | 1.4 ms | 5.6 ms |

**Verdict:** parsing is not our cost: the program is 790 ms and extraction 260 ms. And oxc has no types. So no parser change. If one is ever needed, Vite's own parser costs no dependency.

**Sources:** https://unpkg.com/vite@8.4.1/dist/node/index.d.ts ; https://unpkg.com/rolldown@1.3.4/dist/experimental-index.d.mts ; https://unpkg.com/oxc-parser@0.161.0/README.md

### TypeScript 7.1's API (the Go port)

**Status:**

- 7.0.2 has been `latest` since 2026-07-08 and ships no API.
- 7.1.1-rc (2026-12-04) adds `typescript/sync` and `typescript/async`. They spawn `tsc --api` and talk msgpack over pipes, and include snapshots with `update()` and a checker of about 150 methods.
- Plain `typescript@7` no longer has the old JS API, so the `~5.9.3` pin must stay until a move.

**Measured on shadcn-admin**, same work in both:

| Version | Program | Extract |
| --- | --- | --- |
| TS 5.9.3 | 649–983 ms | 455–488 ms |
| TS 7.1.1-rc | 78–86 ms | ~600 ms with `api.batch`, 2.1 s with one call per item |

**Assessment:**

- **Would replace:** the `ts.Program` in `code-reader/src/program.ts` and every `ts.*` checker use.
- **Gain:** about half the cold read (≈1.2 s → 0.7 s) and cheap incremental updates.
- **Cost:** a rewrite of about 4.5k lines to remote handles with batched queries, and a 30 MB binary.
- **Risk:** new API with no stability promise.
- **Plan:** after 7.1 is final. Ranked 12.
- **Sources:** https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ ; https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-beta/ ; https://unpkg.com/typescript@7.1.1-rc/dist/api/sync/api.d.ts

### Element to source line: a dev-only source attribute from our own transform

**React 19 has no source info to read:**

- React 19 removed `__source` and `_debugSource` (PR #28265).
- 19.2.3's `jsxDEV` ignores the source argument and keeps only `_debugStack`.
- Vite's dev JSX still passes `{ fileName, lineNumber, columnNumber }` as the fifth argument, and React drops it.

**How the existing tools get it:**

| Tool | How |
| --- | --- |
| `code-inspector-plugin` 2.0.9 | `data-insp-path`, added at build time with Babel |
| LocatorJS | `data-locatorjs-id`, also reads fibers |
| `react-dev-inspector` 2.0.1 | `data-inspector-*`; stale since 2024-07 |
| `vite-plugin-react-click-to-component` | patches the runtime, reads fibers |
| `react-grab` | reads fibers and parses stacks |

None of them is fit to add: they bring Babel, read React internals, or are stale.

**Assessment:**

- **Improves:** `live/src/transform.ts`. It already parses each file and edits it with magic-string, so it can also write `data-agent-src="file:line:col"` at each JSX call site in dev.
- **Measured:** 198 files, 2,268 elements, 21 ms in total.
- **What reads it:**
  - The bridge joins a page control to the code reader's control at the same location, instead of matching by text (05a's "check the map against the live page").
  - `naming.ts` can name an unnamed control from its call site's props or tooltip text. That reaches more than `live.propsAt`, which sees only instrumented components.
- **Limits:**
  - It reaches the DOM only through components that spread `...props` to their root. shadcn, Radix and Mantine do; some don't.
  - It is dev only, so a production build has nothing.
- **Sources:** https://github.com/facebook/react/pull/28265 ; https://unpkg.com/react@19.2.3/cjs/react-jsx-dev-runtime.development.js ; https://github.com/zh-lx/code-inspector/blob/main/packages/core/src/server/transform/transform-jsx.ts

### React Router framework mode routes

- **The gap:** our reader reads `createBrowserRouter`, JSX routes, TanStack and react-admin. It does not read framework mode (`app/routes.ts`, file routes).
- **The free source:** React Router's own Vite plugin puts the resolved route manifest, with files, on the resolved Vite config (`__reactRouterPluginContext.reactRouterConfig.routes`).

**Assessment:**

- **Improves:** `code-reader/src/routes.ts` for framework-mode apps.
- **Cost:** none in dependencies.
- **Risk:** the field is undocumented.
- **Measurement:** a framework-mode fixture's screens appear in `see_app`. Ranked 11: none of the three real apps uses framework mode.
- **Source:** https://unpkg.com/@react-router/dev@8.5.3/dist/vite.js

### Rejected for reading code

- **`ts-morph` 28:** bundles its own TypeScript 6.0.2 beside ours, and adds nothing for reading.
- **`react-docgen-typescript` 2.4.0:** a wrapper over the same checker; no release since 2025-06.
- **`react-docgen` 8.0.4:** Babel and syntax only, so it can't expand `ComponentProps<"button">` or generics.
- **`oxc-parser`, `oxc-resolver`, `es-module-lexer`:** duplicate what Vite and Rolldown, `ts.resolveModuleName` and `this.resolve` give.
- **`@tanstack/router-generator`:** pulls in prettier, Babel, zod and jiti. We already read the `createFileRoute` paths.
- **Reusing the reader's SourceFile in the live transform:** saves about 17 ms per app, not worth coupling the two.

## 5. Exposing tools

### WebMCP status and who consumes it

**The spec**, at `6e0eaa0` (2026-12-04, no commits since), recently gained:

- `outputSchema`
- `getTools()` and `executeTool()`
- `waitForToolsUntil(promise)`
- `exposedTo` (default `[]`)
- a `debugging` annotation

A new explainer proposes a separate `window.toolManager`, which is a possible future rename. The spec does not validate input. Our `webmcp.ts` matches the current IDL.

**Chrome:**

- Dev trial from 146.
- Origin trial 149–156, extended to 162.
- No shipping milestone; current stable is 159.

**Other browsers:**

- Edge: origin trial in 150.
- Firefox: a prototype behind prefs; standards position neutral.
- WebKit: opposes.
- Brave Leo: from 1.102.2.

**Who consumes it:**

- **Playwright 1.64+, Playwright MCP 0.0.86 and playwright-cli:** read page tools with `page.webmcp.tools()` / `callTool()`. This is on by default, and the tools show at the top of every snapshot. Playwright's skill tells the agent to prefer them over driving the UI.
- **Chrome DevTools MCP 1.15.0:** has `list_webmcp_tools` and `execute_webmcp_tool` behind `--categoryExperimentalWebmcp`. It also has a `devtoolstooldiscovery` page event that needs no Chrome flag.
- **ChatGPT desktop's built-in browser:** calls them "site tools".

**The limit:** all of these need native WebMCP: Chromium launched with `--enable-features=WebMCP`, which no tool adds by default. A JS polyfill in the page is not seen, because Playwright reads from its own script world.

**Sources:** https://github.com/webmachinelearning/webmcp/tree/6e0eaa0 ; https://chromestatus.com/feature/5117755740913664 ; https://playwright.dev/docs/api/class-webmcp ; https://github.com/microsoft/playwright-mcp ; https://github.com/ChromeDevTools/chrome-devtools-mcp

**Assessment** (the 11 finding was that the meta pointer alone is never seen; the skill is what works):

- **Improves:** discovery.
- **Measurement:** run the real-apps and demo tasks with Playwright MCP launched with the flag and *no skill*. Count the share of runs that call `run`, plus calls and tokens, against skill plus browser.
- **If it works:** the skill shrinks to "launch with the flag".
- **Code needed:** none. Also call `waitForToolsUntil` on the registration (a few lines).

### A dev-server MCP endpoint in the plugin

- **The pattern:** serve MCP from the Vite dev server and write the server into the project's `.mcp.json`, so a coding agent has `run`, `see_screen`, `find` and `see_app` in its tool list from the start.
- **The calls:** forwarded to the open page over Vite's HMR channel, which adds nothing to the page.
- **Precedents:**
  - antfu's `vite-plugin-mcp` 0.3.2 (SSE transport, SDK v1; copy the pattern, don't depend on it)
  - `next-devtools-mcp` 0.4.2 (Next 16's `/_next/mcp`)
  - `@storybook/addon-mcp` 11.0.2 (`/mcp`)

**Assessment:**

- **Cost:**
  - About 150 lines in the plugin, plus the MCP server SDK on the dev-server side only (`@modelcontextprotocol/server` 2.4.0, or the 1.32.2 package).
  - A page must be open in some tab.
  - The user approves the project server once.
- **Gain:** discovery near 100% for coding agents in dev, with no browser agent in between.
- **Measurement:** discovery share, calls and tokens in Claude Code with the endpoint and no skill.
- **Rank:** 6. It is a new connection to build, while the WebMCP check needs no code.
- **Current MCP spec:** 2026-07-28.
- **Sources:** https://modelcontextprotocol.io/specification/versioning ; https://github.com/modelcontextprotocol/typescript-sdk/tree/5ee54ee

### Rejected for exposing tools

- **`@w3c/webmcp-polyfill` 0.2.1:** its docs say a browser agent still needs native support. It adds nothing in the product but is usable as a test fixture.
- **MCP-B `@mcp-b/global` 7.0.0:** 86 KB gzip, bundles an MCP server, and duplicates our registration.
- **`@mcp-b/webmcp-local-relay`:** needs `document.modelContext` and accepts any origin by default. The dev-server endpoint does the same job without a relay.
- **`@mcp-b/react-webmcp`:** duplicates `packages/connect`.
- **An MCP server inside the page:** nothing connects to it but MCP-B, and it costs about 80 KB.
- **Schema libraries:**
  - Two small schemas, and our checks are semantic, with messages written for the model.
  - No eval-free library would remove those rules, and errors would turn generic. Under strict CSP, valibot 1.1 KB, `@cfworker/json-schema` 6.4 KB and zod/mini 11.5 KB (with `jitless`) work. ajv 8.20 and `@exodus/schemasafe` compile with `new Function` and fail.
  - Check first: if the benchmark logs show no malformed-input errors, there is nothing to win.
- **`webmcp-types` 0.2.1:** types only. It would replace our local `ModelContextTool` type; worth it only when the spec next changes.

## 6. Other Vite and React plugins in this space

| Tool (version, date) | What it does | Overlap / reuse |
| --- | --- | --- |
| `@ui-sdk/core` / `@ui-sdk/react` 0.1.0-beta.24, 2026-12-03 | `window.agent` with snapshot, query and act on its own components, WebMCP, skill, `llms.txt` | The direct competitor. Its benchmark is already our harness (01b) |
| CopilotKit 1.91.0 `WebMCPRegistry`; assistant-ui 0.15.38 `unstable_useWebMcpProvider` | Mirror their frontend tools to WebMCP when the developer opts in (`defaultWebMCPTools` exists in 1.91.0, default off) | Risk: our adapter's tools would be registered twice under the same name, and the second is rejected. Follow-up: set `webmcp: false` on our CopilotKit tools and filter ours out of assistant-ui's provider |
| Chrome DevTools MCP 1.15.0 | CDP accessibility snapshot, WebMCP tools behind a category flag | A consumer of our WebMCP tools (section 5) |
| Playwright MCP 0.0.86 | ai snapshot with refs, WebMCP tools | A consumer (section 5); its format (section 1) |
| react-grab 0.2.0, bippy 0.7.3 | Element to component stack and source by reading fibers | Forbidden (React internals) |
| react-scan 0.5.7 | Render performance | No overlap |
| agentation 3.1.2 | Visual annotations sent to an MCP server | PolyForm Shield license, so no reuse |
| `vite-plugin-react-mcp` 0.0.1-beta.1, 2025-03 | Vite dev-server MCP | Abandoned |
| TanStack | Docs and CLI MCP only, no devtools MCP | None |

## Ranked candidates

Ranked by expected gain per cost on a known weakness, with a measurement that can move.

| Rank | Candidate | Replaces / improves | Gain | Cost | Measurement | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Alias `@testing-library/dom` to a `getConfig` stub | bridge runtime dependency; plugin pre-bundle | −38 KB of the 61 KB engine chunk, same behavior | a few lines in the plugin's bundle step | engine chunk gzip; all bridge, plugin and demo tests green | **test in 12** |
| 2 | Actionability and hit-target check before acting | `driver.ts` `click`, `pointTarget` | presses under an overlay fail with "covered by …" instead of passing | ~40 lines, ~1 KB | new overlay fixture fails correctly; `operate.spec.ts` green; benchmark and real-app correct unchanged or up | **test in 12** |
| 3 | Playwright `roleUtils` for roles and names, copied at a pinned commit | `reader.ts` `roleOf`/`nameOf`/`descriptionOf`, `naming.ts` (drops `dom-accessibility-api`) | right names in shadow DOM, JS-set references, `::before`, placeholder (11/12 against 7/12) | +4.4 KB gzip, Apache-2.0 NOTICE, re-pin by hand | name agreement with Chrome's own on the real apps' task screens; bridge tests green | **test in 12** |
| 4 | Native WebMCP seen by Playwright MCP and Chrome DevTools MCP, plus `waitForToolsUntil` | discovery (the skill) | the agent finds our tools with no skill | no code; a launch flag in the runner | share of runs that call `run` with no skill; calls and tokens against skill + browser | **test in 12** |
| 5 | Dev-only `data-agent-src` from the live transform | map-to-page matching; `naming.ts` fallback | page controls joined to the app map by source location, not text; more unnamed controls named from code | ~21 ms per app in dev; no dependency | share of task-screen controls matched to map entries on the demo and the three real apps; unnamed-after-fallbacks count | **test in 12** |
| 6 | Dev-server MCP endpoint + `.mcp.json` | discovery for coding agents | tools in the coding agent's list from the start | ~150 lines; MCP SDK on the server side | discovery share, calls, tokens in Claude Code with no skill | after 4 |
| 7 | Router's own navigate when its global exists (TanStack, RR framework mode) | `navigate.ts` | a real PUSH: scroll and `useNavigationType` right; exact arrival | ~20 lines; undocumented globals | router fixtures: PUSH, scroll at top, back works | small change |
| 8 | `activeViewTransition.finished` and `fonts.ready` in `settle` | `driver.ts` `settle` | steps after a view transition see the new screen | a few lines | 1 s view-transition fixture; median settle time unchanged | small change |
| 9 | Playwright ai snapshot as the `see_screen` format | `screen.ts` | unknown; the format models see most | 14.2 KB gzip | benchmark A/B: tokens, calls, correct | later |
| 10 | `checkVisibility({ opacityProperty: true })` | `reader.ts` `isShown` | invisible banners and controls left out | one option | `opacity: 0` fixture; bridge tests green | small change |
| 11 | React Router framework-mode routes from its Vite plugin context | `code-reader/src/routes.ts` | framework-mode apps get a map | small; undocumented field | framework-mode fixture in `see_app` | when such an app is in scope |
| 12 | TypeScript 7.1 API for the code reader | `code-reader/src/program.ts` and checker use | cold read ≈1.2 s → 0.7 s; cheap updates | rewrite ~4.5k lines; 30 MB binary | cold and warm read time on the demo and shadcn-admin; identical map | after 7.1 is final |
| 13 | `user.paste` for long values (already listed, 02) | `driver.ts` `fill` | faster long fills | small | 500-character fill time; value saved | already in ideas |
| 14 | Answer Chrome DevTools MCP's `devtoolstooldiscovery` event | `webmcp.ts` | DevTools MCP lists the tools with no Chrome flag | ~30 lines | discovery there | if 4 shows DevTools MCP matters |

**Rejected, one line each, with reasons in the sections above:**

- Navigation API
- `scheduler.*`, `requestIdleCallback`, Long Animation Frames
- Wrapping `fetch`; React `act`
- `@vitest/browser` userEvent; writing our own input sequence
- `aria-query`; IntersectionObserver v2; `computedRole` (flag only)
- browser-use, Stagehand, page-agent heuristics; readability-style extractors
- bippy, react-grab, LocatorJS, click-to-component, react-dev-inspector, code-inspector-plugin
- `oxc-parser`, `oxc-resolver`, `es-module-lexer`, `ts-morph`, both docgen libraries, the TanStack generator
- MCP-B global, local relay and React package; an MCP server in the page; `@w3c/webmcp-polyfill` in the product
- Schema validation libraries

## Experiments for task 12

### 1. Stub `@testing-library/dom` — test in 12

- **Change:** in the plugin's pre-bundle of `core.ts`, alias `@testing-library/dom` to a module exporting `getConfig()`. It returns `{ asyncWrapper: (cb) => cb(), eventWrapper: (cb) => cb(), getElementError: (message) => new Error(message) }`, matching the library's defaults. Then remove the dependency from `packages/bridge/package.json`.
- **Measure:** gzip of the engine chunk in the demo build (now about 61 KB; expected about 23 KB).
- **Keep it if:** `pnpm test`, the bridge, plugin and live browser suites, the demo e2e and the agent-benchmark e2e all pass unchanged.
- **Add:** a size check that fails if `@testing-library/dom` code reappears in the bundle.

### 2. Actionability and hit-target check — test in 12

- **Change:** in `driver.ts`, before every user-event pointer action:
  1. `scrollIntoView({ block: "center" })`.
  2. Check visible, enabled and not inert.
  3. Compare the box over one animation frame (a 15 ms minimum, as Playwright does).
  4. Call `elementsFromPoint` at the center, through shadow roots. The hit must be the target or inside it.
  5. On a cover, retry with `block: "start"`, then `"end"`.
  6. Then fail with `covered by <kind> "<name>"` (the covering element as the reader names it).
- **Fixtures:** a bridge test-app page with a toast over a button, a backdrop left over a form, and a sticky header over a list row.
- **Expected:**
  - The toast and backdrop steps fail with the cover's name, where today they pass.
  - The sticky-header step passes through the scroll retry.
- **Measure:** benchmark and real-app correct, calls and `operate` ms (one set each).
- **Keep it if:** correct does not drop and median `operate` time rises by less than 10%.

### 3. Playwright's `roleUtils` in place of `dom-accessibility-api` — test in 12

- **Change:** copy `roleUtils.ts`, `domUtils.ts` and `cssTokenizer.ts` from Playwright at a pinned commit (Apache-2.0, with its NOTICE) into the bridge. Use `getAriaRole` and `getElementAccessibleName` / `Description` with `beginAriaCaches` around each read.
- **Reference:** launch Chrome with `--enable-blink-features=ComputedAccessibilityInfo`, so `el.computedRole` / `el.computedName` give the browser's own answer.
- **Measure:**
  - The share of controls whose role and name match Chrome's, on every task screen of the three real apps and the two benchmark screens, before and after. Before was 7/12 on the edge cases; Playwright's code got 11/12.
  - Read time per `see_screen`.
  - Gzip change (expected +4.4 KB).
  - Bridge browser tests.
- **Keep it if:** agreement rises and no test breaks.
- **License:** the license question goes to the user with the others (README "Needs the user").

### 4. Native WebMCP without the skill — test in 12

- **Change:** none in the bridge, except calling `document.modelContext.waitForToolsUntil` on the registration promise when it exists. In the real-apps runner, add an arm that drives the browser through Playwright MCP 0.0.86+, with `launchOptions.args: ["--enable-features=WebMCP"]`, and no skill.
- **Approval:** the arm's page sets an approval function, so WebMCP registers (03).
- **Measure:** on the demo and the three real apps' operate tasks, one run each:
  - the share of runs where the agent calls `run`, `see_screen` or `find` through WebMCP
  - calls, tokens and correct answers, against the current skill + browser arm
- **Keep it if:** the share is at least 2 of 3. Then the skill's browser part becomes "launch with `--enable-features=WebMCP`".
- **Cost:** benchmark model usage, under the `bench` lock and within task 12's budget.

### 5. Dev-only source attribute — test in 12

- **Change:** in `live/src/transform.ts`, in dev only, add `data-agent-src="<relative file>:<line>:<col>"` to each JSX element written in the app's source: host elements, and calls to components that spread props.
- **Bridge:** `reader.ts` reads the nearest ancestor-or-self attribute into the control. The app-map join, and `naming.ts` after `live.propsAt`, use it to find the code reader's control at that location and its label, placeholder, tooltip or text.
- **Measure:** on the demo and the three real apps' task screens:
  - the share of page controls joined to a map control by location, against the share matched by text today
  - the count of controls still unnamed after all fallbacks (10f-r had 0 of 383 on task screens, so also run on the non-task screens)
  - the transform's time per file
  - dev page load time
- **Keep it if:** the join share rises clearly and no test breaks.
- **Not in production builds.**

## Follow-ups outside task 12

- **The ~2 s `operate` time:** the name pass is ~30 ms, not where the time goes. Before the "read the page once per step" idea, profile one `operate` call with `performance.mark` per phase (settle, reveal, read).
- **Adapters (`packages/connect`):** if an app turns on CopilotKit's or assistant-ui's WebMCP mirroring, our tools register twice. Set `webmcp: false` on our CopilotKit tools and exclude ours from assistant-ui's provider. One line each; not measured.
- **Mantine switch names carry their description:** this is not a library problem. Chrome itself computes the same name. A fix would be in how `describe` prints names, which is already in `optimization-ideas.md` (05b).
