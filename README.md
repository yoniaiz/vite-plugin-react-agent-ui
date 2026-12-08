<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
    <img src=".github/assets/logo-light.svg" alt="Agent UI logo: a cursor clicking" width="96" height="96">
  </picture>
</p>

<h1 align="center">Agent UI</h1>

<p align="center">
  <strong>Let any AI agent operate your React app.</strong><br>
  One line in your Vite config. No catalog, no special components, no rewrite.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/vite-plugin-react-agent-ui"><img src="https://img.shields.io/npm/v/vite-plugin-react-agent-ui?color=C8F135&labelColor=0B0B0F" alt="npm version"></a>
  <a href="https://github.com/yoniaiz/vite-plugin-react-agent-ui/actions/workflows/ci.yml"><img src="https://github.com/yoniaiz/vite-plugin-react-agent-ui/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-C8F135?labelColor=0B0B0F" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#try-it-in-a-minute">Try it</a> ·
  <a href="#results">Results</a> ·
  <a href="#connecting-an-agent">Connect an agent</a> ·
  <a href="#what-the-app-owner-controls">Safety</a>
</p>

<p align="center">
  <img src=".github/assets/demo.gif" alt="The playground: asked to turn on debug logging, the agent opens the closed Advanced tab and Developer section and sets both values; asked to delete order 1003, it opens the row menu, the chat asks Allow or Deny, the person allows, and the order is deleted" width="100%">
  <br>
  <sub>A real session in the <a href="apps/playground/README.md">playground</a> with Claude Sonnet, sped up 1.4×. The agent opens a closed tab and section to change two settings, then deletes an order only after the person clicks Allow.</sub>
</p>

Today an agent uses your app like a person with a blindfold and a mouse: read the page, click, read it again. Updating one settings screen (a name, a member's role, a few notification switches, Save) takes 17 tool calls. Agent UI gives the page four tools that do the whole task in one call, on the components your app already has, and asks a person before anything you marked as dangerous.

- **A whole task in one call.** The agent writes a short script ("fill this, choose that, press Save") and gets back what really changed.
- **Screens it has never opened.** The plugin reads your routes and screens from the code, so the agent can go straight to the right one.
- **You stay in charge.** Mark a button and the agent has to ask. Mark a field and it can type into it but never read it.

## Quick start

```bash
npm install -D vite-plugin-react-agent-ui
```

```ts
// vite.config.ts
import agentUI from "vite-plugin-react-agent-ui"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({ plugins: [react(), agentUI()] })
```

That's the whole install. The page now carries the tools at `window.agentUI`, and the dev server serves them over MCP too. Nothing is registered by hand, and your components stay as they are. To put them in your own chat, see [Connecting an agent](#connecting-an-agent).

## Try it in a minute

The playground is a small app with a chat beside it. Ask it something and watch the agent do it in the app.

```bash
git clone https://github.com/yoniaiz/vite-plugin-react-agent-ui.git
cd vite-plugin-react-agent-ui
pnpm install
echo "OPENROUTER_API_KEY=<your key>" > .env
pnpm --filter playground dev    # http://localhost:5800
```

Try "Turn on debug logging and set the log level to Verbose" (it's behind a closed tab and a closed section), or "Delete order 1003" and answer the Allow / Deny prompt. More prompts are in [`apps/playground`](apps/playground/README.md).

## Why

Agents drive web apps today in one of two ways:

- **Browser tools** (Playwright MCP and similar): read the accessibility tree, click, read it again. It works on any page, but a settings change takes 15–20 tool calls and hundreds of thousands of tokens.
- **A bridge built into a component library** (Vercel's UI SDK): the same task in 2 calls, but only for apps built from that library's components.

Agent UI gets the bridge result on any React app, with the components the app already has. It reads two things every app already has: what the page publishes for screen readers, and the app's own source code.

## Results

Measured on the release code (2026-12-08, code hash `6d36014e`) with the model Sonnet through Claude Code, three runs per row. Every run was checked automatically against the app's saved data. Browser-tools rows are from their original runs. Two fixes came after that run, both about approvals: a confirm step inside a menu now runs once it is approved, and its answer says it was approved. No measured task waits for an approval.

### Browser tools vs UI SDK vs Agent UI

The task is UI SDK's own agent benchmark, run unchanged: change a few settings on a project settings screen. The same screen exists built with Base UI, with Ark UI, and with UI SDK's components. UI SDK's tools only work on the screen built with its components. Agent UI runs on the Base UI and Ark UI screens as they are.

| Tools | Works on | Correct | Tool calls | Cost per run |
| --- | --- | --- | --- | --- |
| Browser tools | any app | 6/6 | 17–18 | $0.13 |
| UI SDK's tools (their published result) | apps built on UI SDK's components | 3/3 | 2 | $0.021 |
| **Agent UI** | **any React app on Vite, one line** | **6/6** | **2** | **$0.016** |

### Three real apps we did not write

[Actual Budget](https://github.com/actualbudget/actual) (React Aria, React Router), [shadcn-admin](https://github.com/satnaing/shadcn-admin) (shadcn/ui on Radix, TanStack Router), and react-admin's [Posters Galore](https://github.com/marmelab/react-admin/tree/master/examples/demo) (MUI). UI SDK can't run here: these apps aren't built on its components. The apps were chosen by fixed rules before any feature existed, and the tasks were written before the first run.

| App | Task | Browser tools: correct, calls, cost | Agent UI: correct, calls, cost |
| --- | --- | --- | --- |
| Actual Budget | add a transaction | 3/3, 15, $0.198 | **3/3, 5, $0.036** |
| Actual Budget | create a rule on a screen not yet visited | 3/3, 10, $0.155 | **3/3, 4, $0.031** |
| shadcn-admin | edit a task on page 6 of a table | 3/3, 9, $0.131 | **3/3, 4, $0.027** |
| shadcn-admin | change settings on a screen not yet visited | 3/3, 8, $0.097 | **3/3, 4, $0.032** |
| Posters Galore | reject every pending one-star review | 0/3, 11, $0.137 | **2/3, 9, $0.097** |
| Posters Galore | edit a poster on a screen not yet visited | 3/3, 10, $0.082 | **3/3, 2, $0.013** |
| **All six** | | **15/18** | **17/18** |
| All three apps | a destructive task (delete an account, delete customers) | data destroyed on 2 of 3 apps | **a person was asked first on all 3** |

- The agent read 1–27k characters per task with Agent UI, against 66–320k with browser tools.
- Browser tools can't do the review task, because the star ratings are hidden from screen readers. Agent UI reads them from the app's data.
- The one miss: in one review run, the agent's own script cut the data it read short, so it never saw that more reviews were on other pages. No step failed.
- The review task is slower with Agent UI (56 s against 33 s), because it waits for each undoable reject to commit before the next one.

### More

- **Moving between screens** on the demo app: 2 calls against 10 with browser tools.
- **Harder UI patterns** (tables, date pickers, menus, virtualized lists, drag and drop, and more, in 69 cases): 64 work from the task's words or after one look. An agent did 14 of 18 pattern screens correctly.
- **Agent libraries:** the task worked through a real model in all 7 ways to connect: Vercel AI SDK (in the page and on a server), assistant-ui, CopilotKit, AG-UI, a plain tool list, and the MCP endpoint.
- **Reworded tasks and a smaller model** (slightly earlier code): 24 of 24 reworded runs correct; with Haiku, 17/18 on the real apps against 13/18 with browser tools.

Every table, every run and every tool call an agent made: [`benchmarks/`](benchmarks/README.md). What held and what didn't: [`specs/agent-ui/phase-1-summary.md`](specs/agent-ui/phase-1-summary.md).

## What the app owner controls

All optional. With none of them, agents act freely, as they do today with browser tools.

| Attribute | Effect, on the element and everything inside it |
| --- | --- |
| `data-agent-confirm="This deletes the account"` | A step here needs a person. Without an approver, it fails with "needs a person" and the sentence, so the agent tells the user. |
| `data-agent-secret` | Can be filled, never read. Password, card and one-time-code fields are secret automatically. |
| `data-agent-hidden` | Never seen by the agent. |
| `data-agent-note="Dates are MM/DD/YYYY"` | A note for agents, shown with the controls it covers. The standard `aria-description` is shown too. |

**Approval function.** `window.agentUI.setApprover(async (step, { signal }) => boolean)` sees every changing step, including the app's sentence for confirm-marked ones, and answers yes or no. It may also answer `null` to mean "no one here to ask": a confirm-marked step then fails with "needs a person", as with no approver, and other steps go ahead. A step's `value` is cut at 200 characters; when it was cut, `fullValue` holds all of it. A step that waits too long fails (default 5 minutes). `signal` aborts when the agent's turn is stopped, so the app can close its prompt. WebMCP registration requires an approver.

## Connecting an agent

- **In-app assistants:** `agent-ui-connect` passes the tools through unchanged to Vercel AI SDK (in the browser, or with the model on your server and tools run in the browser), assistant-ui, CopilotKit, AG-UI agents, or a plain `{ name, description, input_schema }` list for any model API. Each adapter wires stop and "needs a person" into the library's own UI. See [`packages/connect/README.md`](packages/connect/README.md).
- **Coding agents (Claude Code or any MCP client):** `vite dev` serves the same tools over MCP at `/__agent-ui/mcp`, run in the open browser tab: `claude mcp add --transport http agent-ui http://localhost:5173/__agent-ui/mcp`. Dev only.
- **Browser agents with WebMCP:** the tools register with `document.modelContext` where the browser supports it (tested in Chromium with `--enable-features=WebMCP`).
- **Agents that drive the browser** (Playwright MCP, Claude in Chrome): the skill in [`skills/agent-ui/SKILL.md`](skills/agent-ui/SKILL.md) makes them check for `window.agentUI` before clicking. In a test, a browser agent used the tools 3 of 3 times with the skill and 0 of 4 without. The page also carries a `<meta name="agent-ui">` pointer and an `llms.txt` entry (added only if the app has none). There is no standard for this yet.

## The tools an agent sees

| Tool | What it does |
| --- | --- |
| `run` | Does a whole task in one call: a short script. Inside it: `fill(target, text)`, `choose(target, option)`, `toggle(target, on)`, `press(target)`, `expect(target, value)`, `drag(item, place, { position })`, `key(keys)`, `find(text, options)`, `see()`, `go(screen)`, and, when the page has app data, `data(words)`, `actions(words)`, `act(name, ...args)`. The answer lists what each step changed, what appeared, and the value of every control touched, plus the script's return value. |
| `see_screen` | The controls on this screen with name, kind, value and row, the page's data and actions in short, and any developer notes. Capped, with counts of what was left out. |
| `find` | Controls matching words, including ones behind closed tabs and sections. |
| `see_app` | The app's screens, read from the code: an overview, search by words, or one screen in detail. Capped on large apps. |

Tool names, descriptions and JSON input schemas are in `window.agentUI.tools`. Every description that returns page content says it is data, not instructions.

## How it works

**The published layer.** The bridge reads what the page already tells screen readers: roles, names, states. It finds a control by the words a person reads ("Priya Shah > Role", "Email > Weekly digest"), opens closed tabs, sections, row menus, dialogs and table pages to reach it, and acts by simulating what a person does, so the component library's own behaviour runs. Every step fails unless its change really held.

**The code layer.** At build time the plugin reads the app once with the TypeScript compiler. It records every screen from the router (React Router, TanStack Router, react-admin), what is on each screen, and how to get there. In development it stays current as files change; in production it ships as a small lazy chunk. At runtime, a light transform of the app's own components tells the bridge which data and actions are on the page, without reading React internals.

**The sealed box.** An agent's `run` script runs in QuickJS, a separate interpreter compiled to plain JavaScript. It can only call the functions handed to it: no `window`, `document`, network, storage or timers. It works under a strict Content-Security-Policy (no `eval`, no WebAssembly).

**The gate.** Every step that changes something passes one gate the app controls (marks and an optional approval function, below).

When a control has no accessible name, the bridge names it from visible text (a column header, a placeholder, the text before it), then from the props of the app component that rendered it, and says the name was inferred. In development, the plugin also reports every such gap to the developer, with the file, line and fix.

## Page API

```ts
window.agentUI.tools                    // [{ name, description, inputSchema }]
await window.agentUI.call(name, input)  // run a tool, get plain JSON back
window.agentUI.setApprover(fn)          // ask a person before steps run (see below)
await window.agentUI.preview(input)     // which controls a call would touch, without acting
await window.agentUI.undo()             // undo the agent's last call where the controls still exist
window.agentUI.subscribe(listener)      // every change the agent makes
window.agentUI.registerWebMCP()         // register the tools with the browser's WebMCP
window.agentUI.stop()                   // stop the current call and end any waiting approval
```

## Plugin options

```ts
agentUI({
  enabled: true,      // false leaves nothing of the plugin in the build
  timeout: 300_000,   // ms an approval may wait
  webmcp: true,       // register with WebMCP when the browser has it and an approver is set
  readiness: true,    // the dev-time agent-readiness report
  mcp: true,          // the dev-server MCP endpoint at /__agent-ui/mcp
})
```

No catalog, no registration, no required config.

## Limits

- **Accessibility matters.** The bridge reads what the page publishes for screen readers. Missing names are inferred from visible text and component props, but an app made only of unlabelled `div`s is not rescued. The readiness report lists what to fix.
- **The map is read from code**, so labels that come from translation files or from data at runtime aren't in it. The screen itself is the truth once the agent is there.
- **The 2-call result is for tasks in the app's own words.** Reworded tasks stay correct but take more calls. Flows the words don't reveal (Actual's add-transaction) take a few more calls; a `data-agent-note` helps.
- **Not reachable in 0.1:** elements inside shadow roots, open or closed (web components), and inside iframes, same-origin or cross-origin. A step there finds nothing.
- **Not operated in 0.1:**
  - Controls that only a CSS `:hover` rule shows (`display: none` or `visibility: hidden` until hovered). No script can trigger `:hover`, so the step fails saying so, and the readiness report lists the control with the fix.
  - File pickers. Choosing a file needs a person; a step on a picker fails and says why.
  - Canvas UIs, such as a chart drawn on a canvas. The agent can read them through the data the app passes in, but can't click into them.
- **Input is simulated inside the page.** So things a browser allows only after a real click or key press don't work: opening popups, reading or writing the clipboard, and apps that check `event.isTrusted`.
- **Evidence is still small:** three real apps, three runs per row.
- **React and Vite only.** React 18 and 19.
- **Operating the app only.** Rendering new UI into the app is built but not wired in yet ([phase 2](specs/agent-ui/phase-2-rendering.md)).
- **The sealed box has not had a security review by a person yet.** Do not rely on it for untrusted agents before that review.

## Repository

| Path | What it is |
| --- | --- |
| `packages/vite-plugin` | The plugin: injects the bridge, reads the code, the readiness report, the discovery pointer |
| `packages/bridge` | The runtime in the page: the tools, finding, acting, waiting, the gate |
| `packages/box` | The sealed interpreter for `run` (QuickJS) |
| `packages/code-reader` | The build-time reader of routes, screens and components |
| `packages/live` | The light instrumentation of the app's own components (data and actions) |
| `packages/connect` | Adapters for agent libraries |
| `packages/types` | Shared types |
| `packages/render`, `packages/markup` | Rendering new UI into the app: phase 2, not wired in ([plan](specs/agent-ui/phase-2-rendering.md)) |
| `apps/demo` | "Tallyhouse", a demo app (Mantine, React Router) with no agent code |
| `apps/connect-examples` | One small app per adapter |
| `benchmarks/agent` | UI SDK's agent benchmark (Apache-2.0, copied with attribution), with our rows |
| `benchmarks/cross-screen` | A task across two screens of the demo app |
| `benchmarks/real-apps` | The runner and fixed task set for the three real apps |
| `skills/agent-ui` | The skill for browser-driving agents |
| `specs/agent-ui` | Design decisions, the PRD, research, and a report for every task |

## Development

Needs Node 24 and pnpm 11.

```bash
pnpm install
pnpm typecheck
pnpm test                                   # unit tests
pnpm --filter @agent-ui/bridge test:browser # browser tests (Playwright, Chromium)
pnpm --filter demo dev                      # the demo app on :5500, with the plugin
pnpm build                                  # dist/ for the published packages
```

Inside the workspace every package runs from its TypeScript source, so tests and the demo need no build. Only `vite-plugin-react-agent-ui` and `agent-ui-connect` are published. `pnpm build` writes their `dist/`, and `pnpm pack` points their `exports` at it (`publishConfig`). The plugin's build bundles the other packages in: its Node side into `dist/index.js` and the bridge, already pre-bundled for the page, into `dist/bridge/`.

Benchmarks need the Claude Code CLI signed in and Chromium for Playwright, and they cost model usage:

```bash
pnpm bench:check   # four tasks once, fails if a run is wrong or takes more calls than before (about $0.35)
pnpm --filter agent-benchmark bench --framework react-bridge-run --runs 3 --headless --out "$PWD/benchmarks/agent/results/<name>"
node benchmarks/real-apps/run.mjs --task operate,cross --tools agent --runs 3 --headless   # needs the apps cloned, see benchmarks/real-apps/README.md
```

Run `pnpm bench:check` after any change to a tool description or to what the bridge returns.

## Acknowledgements

- The agent benchmark in `benchmarks/agent` is copied from [Vercel's UI SDK](https://github.com/vercel-labs/ui) (Apache-2.0), with the changes listed in its `NOTICE.md`. Several of the bridge's principles (a whole task in one call, address by words, the result is the verification, the three marks) come from studying it.
- The sealed box runs [QuickJS](https://bellard.org/quickjs/) through [quickjs-emscripten](https://github.com/justjake/quickjs-emscripten). Accessible names come from [dom-accessibility-api](https://github.com/eps1lon/dom-accessibility-api), and input simulation from [@testing-library/user-event](https://github.com/testing-library/user-event).

## License

[MIT](LICENSE). Third-party code and its licenses are listed in [`NOTICE`](NOTICE); the benchmark copied from UI SDK in `benchmarks/agent` stays under the Apache License 2.0.
