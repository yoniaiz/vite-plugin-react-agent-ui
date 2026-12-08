# Changelog

## 0.1.0 (unreleased)

Phase 1: let any AI agent operate and navigate a React app, with one line in the Vite config.

### Added

- **`@agent-ui/vite-plugin`**: `agentUI()` injects the bridge into the page, in development and in production builds. Options: `enabled`, `timeout`, `webmcp`, `readiness`. With `enabled: false` nothing of the plugin is left in the build.
- **Four tools at `window.agentUI`**:
  - `run`: a whole task in one short script, with `fill`, `choose`, `toggle`, `press`, `expect`, `find`, `see`, `go`, `data` and `actions`. The answer lists what each step changed, what appeared, and the value of every control touched.
  - `see_screen`: the controls on the screen, with name, kind, value and row, the page's data and actions in short, and developer notes. Capped, with counts of what was left out.
  - `find`: controls by words, including ones behind closed tabs and sections.
  - `see_app`: the app's screens read from the code (React Router, TanStack Router, react-admin), as an overview, by search, or one screen in detail. Capped on large apps.
- **Page API**: `tools`, `call`, `setApprover`, `preview`, `undo`, `subscribe`, `registerWebMCP`, `stop`.
- **The published layer**: controls are found by the words a person reads, reached through closed tabs, sections, row menus, dialogs, comboboxes and table pages, and acted on the way a person would. Every step fails unless its change held. Actions pending behind an Undo notice are committed before the next step.
- **The code layer**: a build-time read of routes, screens and components with the TypeScript compiler, current in development, a small lazy chunk in production. A light transform of the app's own components exposes their data and actions on the page.
- **Inferred names**: a control without an accessible name is named from visible text, then from the props of the component that rendered it, and the answer says the name was inferred.
- **The sealed box** (`@agent-ui/box`): `run` scripts execute in QuickJS compiled to plain JavaScript, with no `window`, `document`, network, storage or timers. Works under a strict Content-Security-Policy (no `eval`, no WebAssembly). Loaded lazily on the first script.
- **The gate**: every changing step passes the app's marks and optional approval function. Marks: `data-agent-confirm`, `data-agent-secret` (password, card and one-time-code fields automatically), `data-agent-hidden`. Notes for agents: `data-agent-note` and the standard `aria-description`.
- **Agent-readiness report** in development: every control without a name, with the file, line and fix.
- **`@agent-ui/connect`**: adapters for Vercel AI SDK, assistant-ui, CopilotKit and a plain tool list, with stop and "needs a person" wired into each library's UI.
- **Discovery**: WebMCP registration where the browser has it (requires an approver), a `<meta name="agent-ui">` pointer, an `llms.txt` entry, and a skill for browser-driving agents (`skills/agent-ui`).
- **Benchmarks**: UI SDK's agent benchmark with this project's rows, a cross-screen task on the demo app, a fixed task set on three open-source apps, and `pnpm bench:check`.

### Not included

- Rendering new UI into the app (`@agent-ui/render`, `@agent-ui/markup`) is built but not wired in. It is phase 2: [`specs/agent-ui/phase-2-rendering.md`](specs/agent-ui/phase-2-rendering.md).
- The sealed box has not had a security review by a person yet ([SECURITY.md](SECURITY.md)).
