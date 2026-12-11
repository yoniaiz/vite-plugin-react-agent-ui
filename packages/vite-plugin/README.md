# Agent UI

**Let the AI assistant in your React app use the app.** Add one Vite plugin, then hand its tools to your chat.

Your assistant can fill forms, move between screens and act on tables, using the components you already have. You don't write a tool per action or rebuild your UI.

![The playground: the agent opens a closed tab and section to change two settings, then deletes an order only after the person clicks Allow](https://raw.githubusercontent.com/yoniaiz/vite-plugin-react-agent-ui/main/.github/assets/demo.gif)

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

Setup for each: [chat libraries](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/chat-libraries.md).

### Claude Code, Cursor and other coding agents

`vite dev` serves the same tools over MCP, so your coding agent can use the app while you build it:

```bash
claude mcp add --transport http agent-ui http://localhost:5173/__agent-ui/mcp
```

Cursor, other MCP clients and browser agents: [coding and browser agents](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/coding-and-browser-agents.md).

## You stay in charge

Add these attributes to elements to control what agents may do:

| Attribute | What it does |
| --- | --- |
| `data-agent-confirm="This deletes the account"` | A person must approve the step first. |
| `data-agent-secret` | The agent can type into it but never read it. Password, one-time-code and card fields get this automatically, by their `autocomplete`. |
| `data-agent-hidden` | The agent never sees it. |

All optional. The model sees what the agent reads: the names and values of controls, and data your components hold. Hide anything private with `data-agent-hidden`. More, including your own approval function: [safety](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/safety.md).

## Results

On the agent benchmark from Vercel Labs' [UI SDK](https://github.com/vercel-labs/ui) (not the AI SDK), unchanged: update a project's settings screen and save.

| How the agent works the app | Change to the app | Correct | Tool calls | Cost |
| --- | --- | --- | --- | --- |
| Browser tools (click, then read the page again) | none | 3/3 | 17 | $0.131 |
| UI SDK's agent tools | rebuilt on UI SDK's components | 3/3 | 2 | $0.017 |
| **Agent UI** | **one plugin line** | **3/3** | **2** | **$0.017** |

The same result as UI SDK, without rebuilding the app. Three real apps and every run: [results on GitHub](https://github.com/yoniaiz/vite-plugin-react-agent-ui#results).

## Limits

- **It reads what your page tells screen readers.** Unlabelled controls are hard for agents too. In development, the console lists each one with where it is in your source and the fix.
- **Some things are out of reach:** another site's iframes (like payment forms), controls that only a CSS `:hover` rule shows, and file pickers. The agent says so instead of guessing.
- **Agent scripts run in a sandbox** (QuickJS). A script can only call Agent UI's functions; it has no direct access to the page, the network or storage. The sandbox hasn't had an independent security review yet.
- **This is version 0.1.** The API may still change.

All limits: [limits](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/limits.md).

## Docs

- [Chat libraries](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/chat-libraries.md): AI SDK, assistant-ui, CopilotKit, AG-UI, any model API
- [Coding and browser agents](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/coding-and-browser-agents.md): Claude Code, Cursor, WebMCP
- [Safety](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/safety.md): the attributes and the approval function
- [The app map](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/app-map.md): how screens are read from your routes
- [How it works](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/how-it-works.md) and the [reference](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/reference.md): tools, page API, plugin options
- [Limits](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/docs/limits.md)

## License

MIT
