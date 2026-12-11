<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
    <img src=".github/assets/logo-light.svg" alt="Agent UI logo: a cursor clicking" width="96" height="96">
  </picture>
</p>

<h1 align="center">Agent UI</h1>

<p align="center">
  <strong>Let the AI assistant in your React app use the app.</strong><br>
  Add one Vite plugin, then hand its tools to your chat.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/vite-plugin-react-agent-ui"><img src="https://img.shields.io/npm/v/vite-plugin-react-agent-ui?color=C8F135&labelColor=0B0B0F" alt="npm version"></a>
  <a href="https://github.com/yoniaiz/vite-plugin-react-agent-ui/actions/workflows/ci.yml"><img src="https://github.com/yoniaiz/vite-plugin-react-agent-ui/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-C8F135?labelColor=0B0B0F" alt="MIT license"></a>
</p>

<p align="center">
  <img src=".github/assets/demo.gif" alt="The playground: asked to turn on debug logging, the agent opens the closed Advanced tab and Developer section and sets both values; asked to delete order 1003, it opens the row menu, the chat asks Allow or Deny, the person allows, and the order is deleted" width="100%">
  <br>
  <sub>A real session in the <a href="apps/playground/README.md">playground</a> with Claude Sonnet.</sub>
</p>

Your assistant can fill forms, move between screens and act on tables, using the components you already have. You don't write a tool per action or rebuild your UI.

## Quick start

```bash
npm install vite-plugin-react-agent-ui
```

```ts
// vite.config.ts
import agentUI from "vite-plugin-react-agent-ui"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({ plugins: [react(), agentUI()] })
```

Your pages now have the agent tools at `window.agentUI`, in development and in production builds. Next, [connect your assistant](#connect-your-assistant): about 10 lines.

**Requirements:** Vite 6, 7 or 8, and React 19 (React 18 is supported, less tested). Works with any component library: MUI, Radix, Mantine, shadcn or plain HTML. Screens are read from React Router, TanStack Router or react-admin. Not for Next.js or other non-Vite apps.

## How it works

1. **The agent sends one short script for the whole task.** It names controls by the words on screen. `"Priya Shah > Role"` means the Role control in Priya Shah's row.
2. **The plugin runs it the way a person would.** It opens closed tabs, menus and table pages to reach each control, then clicks or types.
3. **Each step is checked.** A step fails unless its change really held, and the answer lists what changed. So the agent doesn't need a second call to look.

A real call from a benchmark run on [Actual Budget](https://github.com/actualbudget/actual), trimmed:

```js
await fill("Payee", "Kroger")
await fill("Category", "Food")
await fill("Payment", "12.34")
```

```json
{
  "ok": true,
  "steps": [
    { "target": "Payee", "did": "field \"Payee\": pressed the cell under the column \"Payee\" to edit it, filled \"Kroger\" and picked the option \"Kroger\"" },
    { "target": "Category", "did": "field \"Category\": pressed the cell under the column \"Category\" to edit it, typed \"Food\" and picked the option \"Food 1,155.00\"" },
    { "target": "Payment", "did": "field \"Payment\": pressed the cell under the column \"Payment\" to edit it, filled \"12.34\"" }
  ],
  "values": { "Payee": "Kroger", "Category": "Food", "Payment": "12.34" }
}
```

The plugin also reads your routes at build time, so the agent can go straight to a screen it has never opened.

## Connect your assistant

### Your app's chat

With Vercel AI SDK, the model runs on your server and the tools run in the page:

```tsx
// in the page
import { agentUIBody, useAgentUIChat } from "vite-plugin-react-agent-ui/ai-sdk"
import { DefaultChatTransport } from "ai"

const transport = new DefaultChatTransport({ api: "/api/chat", body: agentUIBody })
const chat = useAgentUIChat({ transport })
```

```ts
// on your server
import { agentUIToolsFrom } from "vite-plugin-react-agent-ui/ai-sdk/server"
import { convertToModelMessages, streamText } from "ai"

const body = await request.json()
const result = streamText({
  model,
  messages: await convertToModelMessages(body.messages),
  tools: agentUIToolsFrom(body),
})
return result.toUIMessageStreamResponse()
```

Each adapter is part of this package. You only need the chat library you already use:

| Library | Import from |
| --- | --- |
| Vercel AI SDK | `vite-plugin-react-agent-ui/ai-sdk` |
| assistant-ui | `vite-plugin-react-agent-ui/assistant-ui` |
| CopilotKit | `vite-plugin-react-agent-ui/copilotkit` |
| AG-UI (LangGraph, Mastra, …) | `vite-plugin-react-agent-ui/ag-ui` |
| Any model API | `vite-plugin-react-agent-ui/tools` |

Setup for each: [chat libraries](docs/chat-libraries.md).

### Claude Code, Cursor and other coding agents

`vite dev` serves the same tools over MCP, so your coding agent can use the app while you build it:

```bash
claude mcp add --transport http agent-ui http://localhost:5173/__agent-ui/mcp
```

Cursor, other MCP clients and browser agents: [coding and browser agents](docs/coding-and-browser-agents.md).

## You stay in charge

Add these attributes to elements to control what agents may do:

| Attribute | What it does |
| --- | --- |
| `data-agent-confirm="This deletes the account"` | A person must approve the step first. |
| `data-agent-secret` | The agent can type into it but never read it. Password, one-time-code and card fields get this automatically, by their `autocomplete`. |
| `data-agent-hidden` | The agent never sees it. |

All optional. The model sees what the agent reads: the names and values of controls, and data your components hold. Hide anything private with `data-agent-hidden`. More, including your own approval function: [safety](docs/safety.md).

## Try it in a minute

The playground is a small app with a chat beside it:

```bash
git clone https://github.com/yoniaiz/vite-plugin-react-agent-ui.git
cd vite-plugin-react-agent-ui
pnpm install
echo "OPENROUTER_API_KEY=<your key>" > .env
pnpm --filter playground dev    # http://localhost:5800
```

Try "Turn on debug logging and set the log level to Verbose", or "Delete order 1003" and answer the Allow / Deny prompt.

## Why not browser tools or UI SDK?

**Browser tools** (Playwright MCP and similar) click and read the page. They work anywhere but take many calls. **Vercel Labs' [UI SDK](https://github.com/vercel-labs/ui)** (not the AI SDK) does a task in one call, but only in apps rebuilt on its components. Agent UI gives the one-call result to the app you already have.

| | Browser tools | UI SDK | Agent UI |
| --- | :---: | :---: | :---: |
| Works with your components (MUI, Radix, Mantine, shadcn, plain HTML) | ✅ | ❌ | ✅ |
| Knows screens the agent hasn't opened | ❌ | ❌ | ✅ |
| Asks a person before the steps you mark | ❌ | ✅ | ✅ |

## Results

**UI SDK's own agent benchmark**, unchanged: update a project's settings screen (rename it, change a member's role, remove a member, switch notifications, save). All three rows are our runs.

| How the agent works the app | Change to the app | Correct | Tool calls | Cost |
| --- | --- | --- | --- | --- |
| Browser tools (click, then read the page again) | none | 3/3 | 17 | $0.131 |
| UI SDK's agent tools | rebuilt on UI SDK's components | 3/3 | 2 | $0.017 |
| **Agent UI** | **one plugin line** | **3/3** | **2** | **$0.017** |

**Three real open-source apps we didn't write**, one line added to each:

| App | Task | Browser tools | Agent UI |
| --- | --- | --- | --- |
| [Actual Budget](https://github.com/actualbudget/actual) | add a transaction | 3/3, 15 calls | **3/3, 5 calls** |
| [shadcn-admin](https://github.com/satnaing/shadcn-admin) | edit a task on page 6 of a table | 3/3, 9 calls | **3/3, 4 calls** |
| [Posters Galore](https://github.com/marmelab/react-admin/tree/master/examples/demo) | reject every pending one-star review | 0/3 | **2/3, 9 calls** |
| All three | a destructive task | deleted the data on 2 of 3 | **asked a person first, 3 of 3** |

We ran Claude Sonnet three times per row (the destructive task once per app) and checked each run against the app's saved data. Every run and every tool call, plus more tasks: [`benchmarks/`](benchmarks/README.md).

## Limits

- **It reads what your page tells screen readers.** Unlabelled controls are hard for agents too. In development, the console lists each one with where it is in your source and the fix.
- **Some things are out of reach:** another site's iframes (like payment forms), controls that only a CSS `:hover` rule shows, and file pickers. The agent says so instead of guessing.
- **Agent scripts run in a sandbox** (QuickJS). A script can only call Agent UI's functions; it has no direct access to the page, the network or storage. The sandbox hasn't had an independent security review yet.
- **The evidence is still small:** three real apps, three runs per row.
- **This is version 0.1.** The API may still change.

All limits: [limits](docs/limits.md).

## Docs

- [Chat libraries](docs/chat-libraries.md): AI SDK, assistant-ui, CopilotKit, AG-UI, any model API
- [Coding and browser agents](docs/coding-and-browser-agents.md): Claude Code, Cursor, WebMCP
- [Safety](docs/safety.md): the attributes and the approval function
- [The app map](docs/app-map.md): how screens are read from your routes
- [How it works](docs/how-it-works.md) and the [reference](docs/reference.md): tools, page API, plugin options
- [Limits](docs/limits.md)
- [Contributing](CONTRIBUTING.md): setup, tests, benchmarks, repository layout, releasing

## Acknowledgements

The agent benchmark in `benchmarks/agent` is copied from [Vercel's UI SDK](https://github.com/vercel-labs/ui) (Apache-2.0). Several of the plugin's principles come from studying it. The sandbox runs [QuickJS](https://bellard.org/quickjs/) through [quickjs-emscripten](https://github.com/justjake/quickjs-emscripten). Accessible names come from [dom-accessibility-api](https://github.com/eps1lon/dom-accessibility-api), and input simulation from [@testing-library/user-event](https://github.com/testing-library/user-event).

## License

[MIT](LICENSE). Third-party code and its licenses are listed in [`NOTICE`](NOTICE); the benchmark copied from UI SDK stays under the Apache License 2.0.
