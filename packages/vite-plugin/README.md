# vite-plugin-react-agent-ui

One line in a Vite config lets any AI agent operate a React app's UI, know its screens and its building blocks.

Full docs, results and the safety marks: [the project README on GitHub](https://github.com/yoniaiz/vite-plugin-react-agent-ui#readme).

## Install

Works with Vite 6, 7 and 8, and React 18 and 19.

```bash
pnpm add -D vite-plugin-react-agent-ui
```

```ts
import agentUI from "vite-plugin-react-agent-ui"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react(), agentUI()],
})
```

Nothing else: no import in the app, no provider, no catalog. The page gets `window.agentUI`, whose `tools` an agent calls (`run`, `see_screen`, `find`, `see_app` when the app has screens), and WebMCP tools once the app sets an approval function with `window.agentUI.setApprover(fn)`.

Options: `enabled` (default `true`; `false` leaves nothing of the plugin in the build), `timeout` (ms an approval may take, default 5 minutes) and `webmcp` (default `true`). `readiness` (default `true`) turns the agent-readiness report on or off. `mcp` (default `true`) serves the page's tools over MCP at `/__agent-ui/mcp` in `vite dev` only; see `packages/connect/README.md`.

The bridge reaches the app as one pre-bundled set of ES modules, built on first start into the app's Vite cache folder (`node_modules/.vite/agent-ui/`) and rebuilt only when their sources change. Only React stays external, so the app's settings for resolving packages, such as `resolve.preserveSymlinks: true`, don't affect the bridge.

## The app map

At build time the plugin reads the app's code once with the TypeScript compiler and works out the screens from the router: React Router (data routers, `<Routes>`, `useRoutes`), TanStack Router (code-based and file-based) and react-admin (`<Admin>` with its `<Resource name list create edit show>` views at `/name`, `/name/create`, `/name/:id` and `/name/:id/show`, `<CustomRoutes>`, the dashboard and the login page). When the router keeps the path in the URL's hash (react-admin by default, `createHashRouter`, `<HashRouter>`), `go` moves the hash. For each screen it records its headings, controls, sections, texts, links, params and how it is reached.

- In the dev server the reader stays alive. When a file changes it updates the map and pushes it to the page, with no restart and no reload.
- A production build carries the map in its own small chunk, which the page loads only when an agent first asks for it.

`see_app` answers from the map: with no input, the screens, one line each; with `text`, the screens and sections that hold those words and how to get there; with `screen`, one screen in detail. Inside `run`, `go("/settings/team")` or `go("Settings > Team")` moves to a screen through the app's own router, so its guards and loaders run, and `go("/projects/:id", { id: "42" })` fills params. A step whose target is not on this screen fails with the screens that hold it.

### What the map cannot see

The map is read from code, so it is approximate. It cannot see:

- **Labels from translation files.** `t("settings.save")`, `<Trans>` and `<FormattedMessage>` give only a key and maybe a fallback; the words a person sees live in the translation files.
- **Labels from data.** Rows, names and anything else read from an API, a store or props at runtime: an invoice number in a table, a customer's name. The map lists them as coming from data, with the expression (`{invoice.number}`), so an agent knows something is there but not what it says.

It also misses routes it cannot read statically and components past its depth limit. The screen itself is the truth once the agent is there, and every answer says so.

## Navigation and its limits

`go` adds a history entry shaped like the router's own (its counters moved on by one, fresh keys) with the browser's native `pushState`, then sends `popstate`, the event every browser router listens to. The router then matches the URL and runs its guards, loaders and lazy routes as for the browser's forward button. Because of that, the app sees the move as a history traversal (`POP` in React Router, `FORWARD` in TanStack Router), not a push. Paths are relative to Vite's `base`; a router `basename` that differs from it is not read.

## Rendering

Rendering new UI (`see_design`, `render` in `run`, marked surfaces, keep) is phase 2 and not wired in: see `specs/agent-ui/phase-2-rendering.md`.

## Agent readiness

An agent addresses controls by their names, as a screen-reader user does. Where the app gives a control no name, both are stuck. In the dev server the plugin checks each screen once it settles, and each dialog once it opens. It prints one collapsed group per screen in the browser console: controls with no name, form fields with no label, and icons that carry meaning but are hidden from the accessibility tree. Each item comes with where it is in the source (exact where the code reader can tell, otherwise the screen's component) and the fix, such as `add aria-label="Delete"`.

- The check is the bridge's own: the controls that the reader the agent's steps use finds with no accessible name, and hidden icons. The suggested name comes from the element's title, name attribute or icon, else from what the bridge infers (column header, placeholder, the text before it).
- `vite build` ends with a short summary of what the last dev run saw.
- Nothing of it reaches a production build.
- `agentUI({ readiness: false })` turns it off.
