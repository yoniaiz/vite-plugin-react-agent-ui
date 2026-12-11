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

Works with Vite 6, 7 and 8, and React 18 and 19. That's the whole install. The page now carries the tools at `window.agentUI`, and the dev server serves them over MCP too. Nothing is registered by hand, and your components stay as they are. To put them in your own chat, see [Connecting an agent](#connecting-an-agent).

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

## Why this plugin

Agents work web apps today in one of two ways. **Browser tools** (Playwright MCP and similar) click and read the page, which works anywhere but takes many calls. **A bridge built into a component library** (Vercel's UI SDK) does a task in one call, but only in apps rebuilt on its components. This plugin gives the one-call result to the app you already have, and knows more about it than either.

| | Browser tools | UI SDK | This plugin |
| --- | :---: | :---: | :---: |
| Change to your app | none | rebuild it on UI SDK's components | **one line in `vite.config.ts`** |
| Works with your components (MUI, Radix, Mantine, shadcn, plain HTML) | ✅ | ❌ only its own; a plain `<button>` is invisible to it | ✅ |
| A whole task in one tool call | ❌ 17 calls | ✅ | ✅ |
| Logic inside that call ("turn off whatever is on", every row that matches) | ❌ | ❌ a fixed list of steps | ✅ a short script |
| Knows screens the agent hasn't opened | ❌ | ❌ | ✅ read from your routes |
| Reads your app's data and actions (lists, records, store functions), even what the screen doesn't show | ❌ | ❌ only its components' values | ✅ from your components |
| Acts like a person, so your own click and key handlers run | ✅ | ❌ it calls component APIs | ✅ |
| Opens closed tabs, sections, menus and table pages to reach a control | one click per call | ✅ | ✅ |
| A person approves the steps you mark as dangerous | ❌ | ✅ | ✅ |
| Fields the agent can fill but never read | ❌ | ✅ | ✅ |
| Lists what blocks agents in your app, with file and line | ❌ | not needed: its components are built for it | ✅ in the dev console |

It reads two things your app already has: what the page tells screen readers, and your source code.

## Results

### One task, three ways to do it

The task is Vercel UI SDK's own agent benchmark, unchanged: update a project's settings screen (rename it, change its visibility, make a member an admin, remove a member, switch email notifications, save).

| How the agent works the app | What the app needs | Correct | Tool calls | Cost |
| --- | --- | --- | --- | --- |
| Browser tools (click and read the page) | nothing | 3/3 | 17 | $0.131 |
| UI SDK's agent tools | rebuilt on UI SDK's components | 3/3 | 2 | $0.021 |
| **This plugin** | **one line in `vite.config.ts`** | **3/3** | **2** | **$0.017** |

Browser tools and this plugin run on the same screen, built with Base UI. UI SDK's tools only work on its own components, so its row is the same screen rebuilt with them (UI SDK's published result).

### Three real apps we didn't write

| App | Task | Browser tools | This plugin |
| --- | --- | --- | --- |
| [Actual Budget](https://github.com/actualbudget/actual) | add a transaction | 3/3, 15 calls | **3/3, 5 calls** |
| | create a rule on a screen not yet visited | 3/3, 10 calls | **3/3, 4 calls** |
| [shadcn-admin](https://github.com/satnaing/shadcn-admin) | edit a task on page 6 of a table | 3/3, 9 calls | **3/3, 4 calls** |
| | change settings on a screen not yet visited | 3/3, 8 calls | **3/3, 4 calls** |
| [Posters Galore](https://github.com/marmelab/react-admin/tree/master/examples/demo) | reject every pending one-star review | 0/3 | **2/3, 9 calls** |
| | edit a poster on a screen not yet visited | 3/3, 10 calls | **3/3, 2 calls** |
| All three | a destructive task | deleted the data on 2 of 3 | **asked a person first on 3 of 3** |

UI SDK can't run here: these apps aren't built on its components. Browser tools can't see the star ratings at all; this plugin reads them from the app's data.

Claude Sonnet through Claude Code, three runs per row, each checked against the app's saved data, on the release code (2026-12-08). Every run, every tool call, and more benchmarks (screens never opened, 69 hard UI patterns, 7 agent libraries, a smaller model): [`benchmarks/`](benchmarks/README.md).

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

- **In-app assistants:** the plugin's adapter entries pass the tools through unchanged to Vercel AI SDK (`vite-plugin-react-agent-ui/ai-sdk` in the browser, `/ai-sdk/server` with the model on your server and tools run in the browser), assistant-ui (`/assistant-ui`), CopilotKit (`/copilotkit`), AG-UI agents (`/ag-ui`), or a plain `{ name, description, input_schema }` list for any model API (`/tools`). Each adapter wires stop and "needs a person" into the library's own UI. The chat libraries are optional peers: install only the one you use. See [Use with your chat library](packages/vite-plugin/README.md#use-with-your-chat-library).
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
- **Shadow roots and iframes:** controls inside open shadow roots (web components) and same-origin iframes are read and operated like the rest of the page, the `data-agent-*` marks hold there too, and a frame's title shows as part of a control's place. Closed shadow roots and cross-origin iframes (another site's, or sandboxed) are not reachable: the browser keeps them from every script on the page. Every reading answer (`see_screen`, `find`, and a `run` that calls `see()` or `find()`) names such a frame when one is visible, a step whose target isn't found there fails naming the frame first, and nothing inside it is touched.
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
| `packages/vite-plugin` | The plugin: injects the bridge, reads the code, the readiness report, the discovery pointer, and the adapters for agent libraries (`src/connect`) |
| `packages/bridge` | The runtime in the page: the tools, finding, acting, waiting, the gate |
| `packages/box` | The sealed interpreter for `run` (QuickJS) |
| `packages/code-reader` | The build-time reader of routes, screens and components |
| `packages/live` | The light instrumentation of the app's own components (data and actions) |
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

Inside the workspace every package runs from its TypeScript source, so tests and the demo need no build. Only `vite-plugin-react-agent-ui` is published. `pnpm build` writes its `dist/`, and `pnpm pack` points its `exports` at it (`publishConfig`). The plugin's build bundles the other packages in: its Node side into `dist/index.js` and the bridge, already pre-bundled for the page, into `dist/bridge/`.

Benchmarks need the Claude Code CLI signed in and Chromium for Playwright, and they cost model usage:

```bash
pnpm bench:check   # four tasks once, fails if a run is wrong or takes more calls than before (about $0.35)
pnpm --filter agent-benchmark bench --framework react-bridge-run --runs 3 --headless --out "$PWD/benchmarks/agent/results/<name>"
node benchmarks/real-apps/run.mjs --task operate,cross --tools agent --runs 3 --headless   # needs the apps cloned, see benchmarks/real-apps/README.md
```

Run `pnpm bench:check` after any change to a tool description or to what the bridge returns.

## Releasing

A pushed tag `vX.Y.Z` runs [`.github/workflows/release.yml`](.github/workflows/release.yml): install, typecheck, unit tests, build, pack, then publish `vite-plugin-react-agent-ui` to npm with provenance through npm's trusted publishing, so no token is stored anywhere. The job stops if the tag doesn't match the package version, and skips the upload if that version is already on npm.

1. Once: on npmjs.com, the package's Settings → Trusted Publisher → GitHub Actions, with this repository and the workflow `release.yml`.
2. Set the new `version` in `packages/vite-plugin/package.json`, add its entry to [`CHANGELOG.md`](CHANGELOG.md), and merge to `main`.
3. Tag that commit and push the tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.

## Acknowledgements

- The agent benchmark in `benchmarks/agent` is copied from [Vercel's UI SDK](https://github.com/vercel-labs/ui) (Apache-2.0), with the changes listed in its `NOTICE.md`. Several of the bridge's principles (a whole task in one call, address by words, the result is the verification, the three marks) come from studying it.
- The sealed box runs [QuickJS](https://bellard.org/quickjs/) through [quickjs-emscripten](https://github.com/justjake/quickjs-emscripten). Accessible names come from [dom-accessibility-api](https://github.com/eps1lon/dom-accessibility-api), and input simulation from [@testing-library/user-event](https://github.com/testing-library/user-event).

## License

[MIT](LICENSE). Third-party code and its licenses are listed in [`NOTICE`](NOTICE); the benchmark copied from UI SDK in `benchmarks/agent` stays under the Apache License 2.0.
