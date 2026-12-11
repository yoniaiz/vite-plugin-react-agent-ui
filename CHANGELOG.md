# Changelog

## 0.1.3 (2026-12-11)

### Fixed

- **An AI SDK agent in the page can ask a person.** `agentUITools()` kept its approvals to itself, so a step on a control marked `data-agent-confirm` waited 5 minutes for an answer nobody could give, then failed. `createAgentUITools()` from `vite-plugin-react-agent-ui/ai-sdk` returns `{ tools, approvals, stop }`: pass `tools` to `ToolLoopAgent` or `generateText`, show `approvals.list()`, and answer each with `respond(true | false)`, as with `createToolRunner`. `agentUITools()` still works as before.

## 0.1.2 (2026-12-11)

Docs only. A shorter README, with the details moved to [`docs/`](https://github.com/yoniaiz/vite-plugin-react-agent-ui/tree/main/docs): chat libraries, coding and browser agents, safety, the app map, how it works, the reference and the limits. Facts corrected on the way: UI SDK's cost on our own run, the number of runs for the destructive task, which hover controls are out of reach, and which fields are secret automatically.

## 0.1.1 (2026-12-11)

One package. 0.1.0 went out as two packages; the adapters package, `agent-ui-connect`, is removed from npm and its adapters are now part of the plugin.

### Changed

- **The adapters are subpaths of the plugin.** `agent-ui-connect` is gone. Its entries are now `vite-plugin-react-agent-ui/tools`, `/ai-sdk`, `/ai-sdk/server`, `/assistant-ui`, `/copilotkit` and `/ag-ui`. What `agent-ui-connect` itself exported (`agentUI`, `connect`, `createApprovals`, `toolText` and their types) is in `/tools`.
- **The chat libraries are optional peers** of the plugin: `ai`, `@ai-sdk/react`, `@assistant-ui/react`, `@copilotkit/react-core` and `@ag-ui/client`. The plugin in `vite.config.ts` needs none of them, and each adapter needs only its own.

## 0.1.0 (2026-12-11)

The first release. Add one line to the Vite config of a React app, and any AI agent can operate the app's UI and move between its screens, on the components the app already has. It was published as two packages: `vite-plugin-react-agent-ui`, the plugin, and `agent-ui-connect`, adapters for agent libraries (one package from 0.1.1). Everything else in the repository is bundled into the plugin or not published.

### Added

- **`vite-plugin-react-agent-ui`**: `agentUI()` injects the bridge into the page, in development and in production builds. Options: `enabled`, `timeout`, `webmcp`, `readiness`, `mcp`. With `enabled: false` nothing of the plugin is left in the build.
- **Four tools at `window.agentUI`**:
  - `run`: a whole task in one short script, with `fill`, `choose`, `toggle`, `press`, `expect`, `drag`, `key`, `find`, `see`, `go`, and, when the page has app data, `data`, `actions` and `act`. The answer lists what each step changed, what appeared, and the value of every control touched.
  - `see_screen`: the controls on the screen, with name, kind, value and row, the page's data and actions in short, and developer notes. Capped, with counts of what was left out.
  - `find`: controls by words, including ones behind closed tabs and sections.
  - `see_app`: the app's screens read from the code (React Router, TanStack Router, react-admin), as an overview, by search, or one screen in detail. Capped on large apps.
- **Page API**: `tools`, `call`, `setApprover`, `preview`, `undo`, `subscribe`, `registerWebMCP`, `stop`.
- **The published layer**: controls are found by the words a person reads, reached through closed tabs, sections, row menus, dialogs, comboboxes and table pages, and acted on the way a person would. Every step fails unless its change held. Actions pending behind an Undo notice are committed before the next step.
- **Shadow roots and iframes**: controls inside open shadow roots (web components) and same-origin iframes are read and operated like the rest of the page. The `data-agent-*` marks hold there too, and a frame's title shows as part of a control's place.
- **Unreachable frames are named**: closed shadow roots and cross-origin or sandboxed iframes can't be reached by any script on the page. `see_screen`, `find`, and a `run` that reads now name such a frame (its title and origin) when one is visible, and a step whose target isn't found leads with the frame, so the agent tells the user instead of looking elsewhere.
- **The code layer**: a build-time read of routes, screens and components with the TypeScript compiler, current in development, a small lazy chunk in production. A light transform of the app's own components exposes their data and actions on the page.
- **Inferred names**: a control without an accessible name is named from visible text, then from the props of the component that rendered it, and the answer says the name was inferred.
- **The sealed box**: `run` scripts execute in QuickJS compiled to plain JavaScript, with no `window`, `document`, network, storage or timers. Works under a strict Content-Security-Policy (no `eval`, no WebAssembly). Loaded lazily on the first script.
- **The gate**: every changing step passes the app's marks and optional approval function. Marks: `data-agent-confirm`, `data-agent-secret` (password, card and one-time-code fields automatically), `data-agent-hidden`. Notes for agents: `data-agent-note` and the standard `aria-description`.
- **The Confirm rule**: `press("Confirm")` (or OK, Yes, Continue, Accept, Proceed) with no dialog open only presses a control whose whole name is that word. Before, it could fall through to any control that held the word, such as a sidebar link. With no such control the step fails and says no dialog is open.
- **Agent-readiness report** in development: every control without a name, with the file, line and fix.
- **MCP endpoint**: `vite dev` serves the same tools over MCP at `/__agent-ui/mcp`, run in the open browser tab, for Claude Code or any MCP client. Dev only.
- **`agent-ui-connect`**: adapters for Vercel AI SDK (in the browser, or with the model on a server and the tools run in the browser), assistant-ui, CopilotKit, AG-UI and a plain tool list for any model API, with stop and "needs a person" wired into each library's UI.
- **Discovery**: WebMCP registration where the browser has it (requires an approver), a `<meta name="agent-ui">` pointer, an `llms.txt` entry, and a skill for browser-driving agents (`skills/agent-ui`).
- **Benchmarks**: UI SDK's agent benchmark with this project's rows, a cross-screen task on the demo app, a fixed task set on three open-source apps, and `pnpm bench:check`.

### Fixed

- A confirm-marked step inside a menu now runs once approved. Before, clicking Allow outside the menu closed it, and the step failed.
- An approved step's answer says it needed a person and was approved, so the agent doesn't tell the user the app didn't ask.
- An app no longer crashes when it removes an iframe the bridge has acted in. Before, React's focus restore after the removal threw "Could not determine window of node" and the app stopped rendering.
- The app's own clipboard keeps working after the bridge acts. Before, the input simulation replaced `navigator.clipboard` with a test stub for the rest of the session, so the app's "Copy" buttons stopped reaching the real clipboard.

### Not included

- Rendering new UI into the app (`@agent-ui/render`, `@agent-ui/markup`) is built but not wired in. It is phase 2: [`specs/agent-ui/phase-2-rendering.md`](specs/agent-ui/phase-2-rendering.md).
- The sealed box has not had a security review by a person yet.
