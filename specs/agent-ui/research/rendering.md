# Rendering inside the app: mount point, surfaces, frame

Task 07r, 2026-12-05. Package: `packages/render` (`@agent-ui/render`). This covers how rendered UI gets a place inside the app's own React tree with no app code, how the side panel and modal work, and what the renderer reports. Wiring into the plugin, the bridge and `run` is 07's job.

## The mount point in three sentences

A Vite transform puts a small mount component **beside the app's routes**: around the route list given to a React Router data router (`createBrowserRouter`, `createHashRouter`, `createMemoryRouter`), beside every `<Routes>` element, and around what `useRoutes()` returns. Routes are always rendered inside the router and inside every app-wide provider, including providers written inside `App`, so a view rendered there has the app's theme, router and contexts. If an app has no router the transform finds, a fallback mount goes inside the deepest wrapper of what the app passes to `createRoot().render()`, and the route mount wins whenever both exist.

## Options tried

Each option is a strategy of the same transform (`renderMount({ strategies })`, `src/transform.ts`). The test `test/specs/mount.spec.ts` starts one Vite dev server per row, renders two probe views and records what happened (`packages/render/test-output/mount-evaluation.json`).

- **Theme probe**: a box component calls `useMantineTheme()` and renders Mantine's `Button`. Mantine throws when no `MantineProvider` is above it.
- **Router probe**: a box component calls `useLocation()` and `useNavigate()`, shows the path, and navigates when clicked.

Two apps:

- **demo** (`apps/demo`): providers are in `main.tsx` (`StrictMode > MantineProvider > RouterProvider`), routes come from `createBrowserRouter` in `router.tsx`.
- **fixture** (`packages/render/test/fixture`): `main.tsx` renders `<StrictMode><App /></StrictMode>`, and `App` holds `MantineProvider > BrowserRouter > … <Routes>`. Its theme has a different primary color (`forest`, `#0b8a6a`), so a pass cannot be a fluke of the demo's colors.

| Strategy | Where the mount goes | demo theme | demo router | fixture theme | fixture router |
| --- | --- | --- | --- | --- | --- |
| `render-wrap` | beside everything passed to `render()` | no: "MantineProvider was not found in component tree" | no: "useLocation() may be used only in the context of a \<Router\> component." | no | no |
| `render` | inside the deepest single-child wrapper of the `render()` argument | yes: `brand`, button `rgb(65, 85, 240)` | no: same router error | no: `App` is opaque, so the mount sits beside it in `StrictMode` | no |
| `routes` | beside the root routes / `<Routes>` / `useRoutes()` | yes | yes: navigated `/` → `/customers` | yes: `forest`, button `rgb(11, 138, 106)` | yes: navigated `/` → `/reports` |
| `routes` + `render` (the default) | both; the route mount wins | yes | yes | yes | yes |

Wrapping the `render()` argument can never work in general: the mount ends up above whatever it wraps, or beside an opaque component like `App`. In the demo, the router sits beside the mount, not above it. Routes are the one place every routed React app has in common below its providers.

Ideas looked at and not built:

- **Bridging contexts from a separate root** (what `its-fine` does for react-three-fiber). It reads React's fiber tree, and the PRD rules out React internals.
- **Wrapping `App` and walking the element it returns** to find the deepest provider. That only sees the first level of JSX, guesses which elements are providers, and fails as soon as `App` renders a component that renders the providers.
- **Putting a mount in every route component.** Views would remount on every navigation and lose their state.

## How the chosen mount works

- **Transform** (`src/transform.ts`, `enforce: "pre"`, TypeScript parser and `magic-string`, the same tools as `@agent-ui/live`). It only acts on names imported from `react-router` or `react-router-dom` (named or namespace imports). A local function called `createBrowserRouter` or a local `Routes` component is left alone.
  - `createBrowserRouter(routes)` becomes `createBrowserRouter(__agentUIRoutes(routes, Outlet))`. `Outlet` is imported from the same module.
  - `<Routes>…</Routes>` becomes `__agentUIWithMount(<Routes>…</Routes>, "routes")`, inside braces when it is a JSX child.
  - `useRoutes(x)` becomes `__agentUIWithMount(useRoutes(x), "routes")`.
  - In a file that imports `createRoot` or `hydrateRoot`, `render(<A><B>…</B></A>)` gets `{__agentUIMountElement("render")}` before the closing tag of the deepest element that has a single child element. An argument that is not JSX gets the mount beside it.
- **Runtime** (`src/mount.tsx`, about 1 KB gzip, the only part that loads with the app).
  - `__agentUIRoutes` wraps each top-level route:
    - `Component` and `ErrorBoundary`, so the mount survives the app's error page (the demo's 404 is its root `ErrorBoundary`);
    - or `element` and `errorElement`;
    - or a function `lazy`, whose result is wrapped;
    - a route with none of these gets `Outlet` plus the mount.
  - Each wrapper renders the original route, then `<AgentUIMount kind="routes" />`.
- **Registry.** Mounts register in a layout effect, in a registry on `globalThis`, so two copies of the module still share it. The render host draws its surfaces through the active mount. That is the highest-priority mount (`routes` before `render`), and among equals the first one registered.
- **Nested routes.** A route mount marks its subtree with a context, so `<Routes>` nested in a route screen does not add a second mount.
- **Portal.** The mount renders the surfaces with `createPortal` into one `div[data-agent-ui="surfaces"]` at the end of `body`. The portal keeps React context, so a view has the app's providers and router. Its DOM sits outside the app's layout, so it cannot change it.

## Surfaces

One `Surface` component takes `kind: "panel" | "modal"`. Both use the same frame, tab list and view body; only the outer box differs. A marked div and an in-place position (09) are meant to be more kinds of the same thing.

- **Side panel: overlay, not push.** The panel is fixed to the right edge, 420 px wide (full width on narrow screens), and draws over the page. Pushing the page needs one of two things, and both change the page:
  - reserving room in the app's own layout: fixed and sticky parts such as the demo's `AppShell` header and navbar, and anything sized in `vw`, are placed against the window, so a margin on `html` or `body` does not move them;
  - turning `body` into the scroll container: a `transform` on it would capture fixed elements, but then `window` scroll, `scrollY` and scroll listeners stop working.

  The panel overlays only while it has views. Close hides it. The test checks that the page's own content box does not move or resize. A developer who wants an in-flow panel marks a div as a surface (09).
- **Modal**: a centered dialog with a backdrop, `aria-modal`, and focus moved to it. Escape and the close button hide it.
- **Layering.** The surface's `z-index` is one below the app's lowest popover, dropdown or tooltip layer token. With Mantine, `--mantine-z-index-popover: 300` gives 299. That keeps the surface above the app's fixed header (100) and modal (200), and dropdowns opened from inside a view still show above the panel. Without such a token, the `z-index` is 1000.

## The frame

Every view is drawn only through `Frame`. `ViewBody` is reachable only from it, so no view renders without the frame. The frame has:

- the title, as a heading;
- "✦ Made by the assistant", with a tooltip saying it was not made by the app;
- Undo, which takes back the last change to this view;
- Close, which hides the surface. Views stay alive while it is hidden, and `onClose` gets `{ surface, views, by: "user" }`;
- a building state: `role="status"`, `aria-busy`, skeleton lines that respect reduced motion;
- a polite error state: "This view couldn't be shown. The assistant has been told what went wrong and can try again.", with the message under Details;
- tabs (`role="tablist"`) when a surface has more than one view. Inactive views stay mounted and hidden, so their local state survives a tab switch.

**Styling.** The frame's CSS is a constructed stylesheet in `document.adoptedStyleSheets`. It works under a `style-src` CSP that blocks `<style>` tags, and it never touches the app's own sheets. Its values are custom properties set on the surface (`src/tokens.ts`):

- **text, font, background**: the `body`'s computed values, so the panel matches the page behind it.
- **accent, muted, border, radius, z-index**: custom properties defined on `:root`, `html` or `body`, found at runtime by walking `document.styleSheets`, and resolved with `getComputedStyle`. The code reader's tokens come first when passed in, most used first. Names are matched by keyword:
  - accent: `primary`, `brand` or `accent`, leaving out light, hover and text variants;
  - muted: `dimmed` or `muted`;
  - border, and radius: a plain or `-md` name first.

On the demo this gives (read from the page in the dev test): accent `#4155f0` from `--app-brand`, radius 12 px from `--app-radius`, muted `#868e96` and border `#ced4da` from Mantine's variables, z-index 299, font Inter, and background `rgb(247, 248, 251)`. With no tokens the frame falls back to system colors.

## The renderer

`createRenderHost({ components, vocabulary?, tokens?, capabilities?, budget? })`:

```ts
render({ title, source, surface? }) -> Promise<{ id, shown, layout, warnings? } | { id?, errors, warnings? }>
replace(id, view) -> same
remove(id) -> boolean
undo(id?) -> Promise<{ undone: "render" | "replace" | "remove" | null, id?, result? }>
open(surface?), close(surface?), onClose(listener) -> unsubscribe, views(), dispose()
```

**What `source` can be:**
- markup, one or more JSX elements, which the host wraps as `function AssistantView() { return (<>…</>); }` on the same lines;
- declarations, where the last capitalized component is the view, as in the box's contract.

**The steps of a render:**

1. **Parse and check.** The host checks the exact text the box will run, with `parseMarkup` and, when a vocabulary is given, `checkMarkup`. Columns on line 1 are shifted back after the added `<>`. A failed check creates no view. Its errors are the 07a messages, without `severity`.
2. **Resolve names.**
   - Capitalized names in the source are looked up in the component table. Each one found becomes a capability: a plain function wrapper around the real component, because the box only treats functions as element types and Mantine components are `forwardRef` objects.
   - Each compound member used (`Table.Td`, `Card.Section`) gets its own wrapper. It is attached to the root in the box by a line appended after the source (`Table.Td = __agentUIMember0;`), so line numbers stay the same.
   - A tag that is neither in the table nor local is an `unavailable` error.
3. **Run in the box.** There is one box per view version. The React hooks `useState`, `useReducer`, `useMemo`, `useCallback`, `useEffect`, `useLayoutEffect` and `useId`, plus the `capabilities` option, are handed in. `defineComponent` runs the source. Everything the agent wrote runs in QuickJS, and the browser never compiles it.
4. **Show it.** The view goes into the frame inside an error boundary keyed by version. A layout effect reports the commit, and `componentDidCatch` reports a throw.
   - A throw sets the error state, disposes that box and returns `{ id, errors: [{ kind: "threw", message, line, component }] }`.
   - The component is the agent's own declaration around the error's line. React's component stack names box components "component" (see "Found outside scope" in the 07r report).
   - The id stays valid, so `replace` fixes the view in place.
5. **Measure** after two frames:
   - `empty`: no text and no sized control or media;
   - `overflows`: any element's right edge, the viewport's scroll width or the content's scroll width is past the visible box. It comes with `overflow: { by, element }`, for example `<table> "Invoice Customer…"`;
   - `scrolls`: the content is taller than the visible area;
   - `width`, `height`, `visibleHeight`.

   `shown` is `{ surface, title, tabs, text }`, where `text` is the first 300 characters of the visible text.

**Box lifetime.** A box is disposed after its content unmounts, from a `setTimeout` in the effect cleanup that the next setup cancels. Without that, Strict Mode's mount, unmount and mount again would dispose a live box.

**Undo** keeps one list of operations:
- taking back a `render` removes the view;
- taking back a `replace` rebuilds the previous version from its source (local state starts again);
- taking back a `remove` puts the view back in its old tab position.

The frame's Undo takes back the last operation on that view.

## Results

Browser tests (`pnpm --filter @agent-ui/render test:browser`), 22 tests:
- `dev`: the demo on the Vite dev server, through `packages/render/test/vite.config.ts` with root `apps/demo`, port 6140;
- `prod-csp`: the demo's production build served with `Content-Security-Policy: script-src 'self'; object-src 'none'; base-uri 'self'`, port 6141;
- `mount`: the evaluation above, ports 6150 to 6157.

The panel tests run in both `dev` and `prod-csp`:

- **Summary card.** A summary card made of `SectionCard`, `SimpleGrid`, `Text`, `Table` with `Table.Tbody`, `Table.Tr` and `Table.Td`, `StatusBadge`, `Group` and `Button`, with a local `InvoiceRow` and a `.map`, renders in the panel. It passes the checker with no warnings.
  - Mantine's `Button` has the theme's brand color.
  - The frame's mark is the app's `--app-brand`, the font is Inter, and the background and text are the page's own.
  - The page's own content box keeps the same position and size.
  - There are no console errors or warnings.
  - Screenshot: `apps/demo/screenshots/side-panel.png`.
- **Mistakes.** Unknown component, unknown prop, value not allowed, missing required prop and syntax error each come back as their message. No view is created.
- **A throwing component.** The error state shows, and the agent gets `TypeError: cannot read property 'toFixed' of undefined (thrown while rendering <Totals>)`, line 3. The app's navigation still works, and `replace` with the fix shows `0.00` in the same view.
- **Empty and overflow.** `<Stack></Stack>` is reported empty. A row of eight 120 px cells overflows by more than 400 px.
- **Tabs, undo, close, modal.** Two views make two tabs, and switching keeps both. The frame's Undo removes the second view. Close hides the panel, the view stays, and `onClose` fires with `by: "user"`. `open()` shows it again, and `undo()` removes the first view. A modal view gets the same frame, and Escape closes it.
- **Theme and router from inside.** `useMantineTheme().primaryColor` is `brand`. `useLocation()` gives `/`, and clicking a rendered button calls the app's `navigate("/customers")`. The page changes, and the view, which is still mounted, shows `/customers`.
- **CSP.** In `prod-csp` the header is present and an inline script is blocked (`script-src-elem inline`). A stateful counter rendered from the box then works, with no `script-src` violations.

## Limits

- **Routers.** Only React Router (v6.4+ data routers, `<Routes>`, `useRoutes`) is recognized. TanStack Router, the other router `decisions.md` names, is not yet: the same idea fits `createRootRoute({ component })`, but it is untested.
- **Without a router**, the fallback sees only the JSX written in the `render()` call. Providers inside `App` are missed, as the fixture row shows.
- **Providers inside a layout route.** A provider written inside a layout route (for example around `<Outlet />` in `AppLayout`) is below the mount and is not seen. App-wide providers sit above the routes by convention.
- **Routes defined in a separate file.** The transform needs `createBrowserRouter`, `<Routes>` or `useRoutes` to be imported from `react-router(-dom)` in the file that calls it. Routes built in one file and passed in from another are fine, because the call is what gets wrapped. A re-export through the app's own module is not followed.
- **Moving between top-level routes.** If the active mount changes, views remount and lose local state. This happens with two top-level routes that have different root components, or when the root route switches to its error boundary.
- **Overlay.** The panel covers the right 420 px of the page while it is open.
- **Box component names.** React component stacks name box components "component". For a throw in a host component, the host takes the first capitalized frame that is not its own.
- **The vocabulary in the page.** The test passes the demo's vocabulary to the page with `examples` and `description` removed. That is still sizable: the full vocabulary is 929 KB of JSON. 07 decides what reaches the page.

## Wired into the plugin and `run` (07)

With the plugin line alone, `run` gains `render(view, { title, surface })`, `replace(id, view, { title })` and `remove(id)`. The component table is generated from the vocabulary, and everything loads on the first `render`. The rules are in `decisions.md` under 07. The steps are below.

- **The mount.** `agentUI()` now returns two plugins: 07r's `renderMount()` (`enforce: "pre"`) and the plugin itself.
- **What 07 changed in 07r's transform.** The fallback no longer goes inside a `<Routes>` that is written straight inside `createRoot().render()`. It now stops at that element's parent, and the `<Routes>` is wrapped as well. Before the change, the mount became a child of `<Routes>`, and React Router refused it. This was found by the plugin's `rr-browser` fixture.
- **The table.** `virtual:agent-ui/components` is generated from the same vocabulary as `see_design`. It imports each component the way the app does, with imports resolved from the app's root, and adds the package hooks the app imports. It loads together with the design data when `run` first calls `render`.

### A correction round with a real agent

This was run on 2026-12-05. It used the Claude Code CLI the way the benchmark harness calls it (`claude -p … --tools Bash --strict-mcp-config`, with the session env unset, under the `bench` lock), with model `claude-sonnet-5-5`. It drove the demo through the cross-screen harness's dev server and `openScreen`. The tools were `run`, `see_screen`, `find`, `see_app` and `see_design`, as `agentUI.tools` lists them.

**Round 1.** The task asked for a summary card that used SectionCard's `subtitle` prop, which SectionCard does not have. The agent read `see_design` first, saw the props, and wrote `description` on the first try. It took 3 calls (`see_design`, `run`, `done`) and $0.040. Nothing failed, so this round does not show a correction.

**Round 2.** The same task, with one more line: "Render it in your very first tool call, without reading the design first, and write SectionCard's subtitle prop exactly as asked. If the page reports a mistake, fix it." It took 3 calls (`run`, `run`, `done`), 9.7 s and $0.037. Both rounds together cost $0.077 of the $2 limit.

The failed call:

```
run {"script":"await render(`<SectionCard title=\"Needs attention\" subtitle=\"Invoices to chase this week\"><div><div>Overdue</div><div>$123,800.00 across 11 invoices</div></div><div><div>Open</div><div>$46,950.00 across 5 invoices</div></div><Button>Send reminders</Button></SectionCard>`, { title: \"Overdue summary\" });"}
```

```json
{"ok":false,"error":{"message":"Line 1: render \"Overdue summary\" failed (lines and columns are within the view):\n1:38: <SectionCard> has no prop \"subtitle\". Its props: title, description, action, children, padded. designDetail(\"SectionCard\") lists all.\nNothing new is shown; send the fixed view.","line":1},"steps":[],"values":{},"views":[{"do":"render","title":"Overdue summary","errors":[{"kind":"unknown-prop","line":1,"column":38,"message":"<SectionCard> has no prop \"subtitle\". Its props: title, description, action, children, padded. designDetail(\"SectionCard\") lists all.","component":"SectionCard","prop":"subtitle"}]}]}
```

The agent's note between the calls: "The page says the prop is `description`, not `subtitle`. The task said to write `subtitle` exactly, but the page reported it as a mistake, so I'll fix it."

The corrected next call:

```
run {"script":"await render(`<SectionCard title=\"Needs attention\" description=\"Invoices to chase this week\">…same…</SectionCard>`, { title: \"Overdue summary\" });"}
```

```json
{"ok":true,"steps":[],"values":{},"views":[{"do":"render","title":"Overdue summary","id":"view-1","shown":{"surface":"panel","title":"Overdue summary","tabs":["Overdue summary"],"text":"Needs attention Invoices to chase this week Overdue $123,800.00 across 11 invoices Open $46,950.00 across 5 invoices Send reminders"},"layout":{"empty":false,"overflows":false,"scrolls":false,"width":387,"height":235,"visibleHeight":851}}]}
```

The transcript shows the checker's text from before one fix. The message ended with `designDetail("SectionCard") lists all.`, and `designDetail` is the old reader name, not a tool the agent has. Since this run, the checker writes `see_design({ name: "SectionCard" }) lists all.` and `see_design({ text: "…" })`.
