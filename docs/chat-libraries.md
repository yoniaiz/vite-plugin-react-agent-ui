# Use it with your chat library

This page shows how to connect Agent UI (`vite-plugin-react-agent-ui`) to your chat library, so the agent in your chat can use the agent tools.

Jump to: [Vercel AI SDK](#vercel-ai-sdk) · [assistant-ui](#assistant-ui) · [CopilotKit](#copilotkit) · [AG-UI](#ag-ui) · [Anything else](#anything-else-a-plain-tool-list) · [WebMCP](#with-webmcp)

| Entry | For | Needs |
| --- | --- | --- |
| `vite-plugin-react-agent-ui/ai-sdk` | Vercel AI SDK in the browser | `ai` 7, `@ai-sdk/react` 4 |
| `vite-plugin-react-agent-ui/ai-sdk/server` | Vercel AI SDK, the model on your server | `ai` 7 |
| `vite-plugin-react-agent-ui/assistant-ui` | assistant-ui | `@assistant-ui/react` 0.15 |
| `vite-plugin-react-agent-ui/copilotkit` | CopilotKit | `@copilotkit/react-core` 1.91 |
| `vite-plugin-react-agent-ui/ag-ui` | any AG-UI agent | `@ag-ui/client` 1.0 |
| `vite-plugin-react-agent-ui/tools` | any model API: a plain tool list and runner, plus the shared pieces (`agentUI`, `connect`, `createApprovals`, `toolText` and their types) | nothing |

- Each adapter turns the agent tools into your library's tool format. `agentUI()` in your Vite config puts the agent tools on the page as `window.agentUI`.
- Tool names, descriptions and JSON schemas pass through unchanged.
- Every tool call runs in the page. No adapter calls a model.
- Install only the library you use. Each one is an optional peer dependency, and the plugin itself needs none of them.
- A dev dependency is enough, since Vite bundles the adapters into your app. One exception: a server that imports `vite-plugin-react-agent-ui/ai-sdk/server` at runtime needs the package as a regular dependency where it runs.

Every adapter handles these the same way:

- **Stop.** Your library's stop (or abort signal) also stops the call in the page. A waiting approval ends with the turn.
- **Steps that need a person.** A step on a control marked `data-agent-confirm` waits for Allow or Deny, with the app's sentence. assistant-ui and CopilotKit show it in the chat. With the others you show `approvals` yourself. Other steps run without asking.

An example app for each library is in the repository: [`apps/connect-examples/<name>/main.tsx`](https://github.com/yoniaiz/vite-plugin-react-agent-ui/tree/main/apps/connect-examples).

## Vercel AI SDK

The model runs on your server and the tools run in the browser, so your keys stay on the server.

```tsx
import { agentUIBody, useAgentUIChat } from "vite-plugin-react-agent-ui/ai-sdk"
import { DefaultChatTransport } from "ai"

const transport = new DefaultChatTransport({ api: "/api/chat", body: agentUIBody })
const chat = useAgentUIChat({ transport })
```

```ts
import { agentUIToolsFrom } from "vite-plugin-react-agent-ui/ai-sdk/server"
import { convertToModelMessages, streamText } from "ai"

const body = await request.json()
const result = streamText({ model, messages: await convertToModelMessages(body.messages), tools: agentUIToolsFrom(body) })
return result.toUIMessageStreamResponse()
```

- **Server.** `agentUIBody` sends the agent tools with every request. `agentUIToolsFrom(body)` turns them into tools whose calls go back to the browser.
- `useAgentUIChat` is `useChat` with the tools wired in. It runs each tool call (`onToolCall`), adds the result (`addToolOutput`), and sends again when all results are in.
- **Approvals.** AI SDK has no confirmation step for tools that run in the browser. `chat.approvals` is an array of what waits for a person. Match each item to its tool call by `call` (the tool call id), and answer with `respond(true | false)`.
- **Stop.** `chat.stop()` also stops the page.

### An agent that runs in the page

For `DirectChatTransport`, `ToolLoopAgent` or `generateText`:

```ts
import { createAgentUITools } from "vite-plugin-react-agent-ui/ai-sdk"
import { ToolLoopAgent } from "ai"

const { tools, approvals, stop } = createAgentUITools()
const agent = new ToolLoopAgent({ model, tools })
```

- **Approvals.** `approvals` works as in [AG-UI](#ag-ui): `approvals.list()` gives what waits for a person, `approvals.subscribe(fn)` tells you when that changes, and `approvals.forCall(toolCallId)` gives one tool call's. Answer each item with `respond(true | false)`. In React, `useSyncExternalStore(approvals.subscribe, approvals.list)` keeps the list on screen.
- **Stop.** The AI SDK abort signal (`useChat`'s `stop()`, or `abortSignal` in `generateText`) also stops the call in the page and ends a waiting approval. `stop()` stops only the page, not the agent.
- `agentUITools()` gives the same tools without the approvals, for an app with no step marked `data-agent-confirm`. There, such a step would wait out the timeout (5 minutes by default), then fail.

## assistant-ui

For `@assistant-ui/react` 0.15.

```tsx
import { agentUIToolkit } from "vite-plugin-react-agent-ui/assistant-ui"
import { AssistantRuntimeProvider, AuiConfig, Tools } from "@assistant-ui/react"
import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/react-ai-sdk"

const toolkit = agentUIToolkit()
const runtime = useChatRuntime({ transport, sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls })

<AssistantRuntimeProvider runtime={runtime} config={AuiConfig({ tools: Tools({ toolkit }) })}>
```

- **Server.** Use `tools: frontendTools(body.tools)` from `@assistant-ui/react-ai-sdk`, as for any assistant-ui frontend tool.
- **Approvals.** A step that needs a person pauses the tool through assistant-ui's own `human()`. The default tool UI shows the request with Allow / Deny. Pass `agentUIToolkit({ render })` to use your own UI.
- **Stop.** While a tool waits, the composer's cancel button is off. `runtime.thread.cancelRun()` stops it.
- **Notes.** Use a runtime that runs frontend tools, such as `useChatRuntime`. The local runtime (`useLocalRuntime`) doesn't run them.

## CopilotKit

For `@copilotkit/react-core` and `@copilotkit/runtime` 1.91, v2 API.

```tsx
import { useAgentUITools } from "vite-plugin-react-agent-ui/copilotkit"
import { CopilotChat, CopilotKitProvider } from "@copilotkit/react-core/v2"

function AgentTools() {
  useAgentUITools()
  return null
}

<CopilotKitProvider runtimeUrl="/api/copilotkit">
  <AgentTools />
  <CopilotChat />
</CopilotKitProvider>
```

```ts
import { BuiltInAgent, CopilotRuntime, createCopilotRuntimeHandler } from "@copilotkit/runtime/v2"
import { createCopilotNodeHandler } from "@copilotkit/runtime/v2/node"
import { createOpenAI } from "@ai-sdk/openai"

const model = createOpenAI({ apiKey: process.env.OPENAI_API_KEY }).chat(process.env.OPENAI_MODEL!)
const runtime = new CopilotRuntime({ agents: { default: new BuiltInAgent({ model }) } })
const handle = createCopilotNodeHandler(createCopilotRuntimeHandler({ runtime, basePath: "/api/copilotkit" }))
```

- **Server.** Use a `CopilotRuntime` with any agent that takes client tools, such as `BuiltInAgent`.
  - Nothing about the agent tools goes on the server. The page sends them with every run, and the runtime hands each call back to the page.
  - Mount `handle(request, response)` for every path under `/api/copilotkit` in Node, Connect or Express. The page uses `/info` and `/agent/<name>/run` under it.
  - `apps/connect-examples/server/plugin.ts` does this in a Vite dev server, with OpenRouter as the model.
- **Approvals.** A step that needs a person shows in the tool call's render in the chat. The hook also returns `approvals`, an array of what waits.
- **Stop.** CopilotChat shows no stop button while a tool runs. `useCopilotKit().copilotkit.stopAgent({ agent })` stops the run. The hook's `stop()` stops only the call in the page.
- **Notes.**
  - The tools are CopilotKit frontend tools (`useFrontendTools`). Their schemas pass through as Standard JSON Schema.
  - CopilotChat ignores Enter and keeps Send disabled until the runtime's `/info` answers. A message typed earlier stays in the box, unsent. Scripts that drive the chat should wait for Send to be enabled.
  - At startup the runtime logs that listing and clearing threads need `identifyUser`. That's about CopilotKit's thread list, not tools: runs work without it. Pass `identifyUser` if your app lists threads.

## AG-UI

For `@ag-ui/client` 1.0, and any agent served over AG-UI (the protocol LangGraph, Mastra and others speak), or your own.

```ts
import { createAgentUIRunner } from "vite-plugin-react-agent-ui/ag-ui"
import { HttpAgent } from "@ag-ui/client"

const agent = new HttpAgent({ url: "/api/agent" })
const runner = createAgentUIRunner(agent)

agent.addMessage({ id: crypto.randomUUID(), role: "user", content: text })
await runner.run()
```

- `runner.run()` runs the agent, runs its tool calls in the page, and repeats until no calls remain (10 runs at most: `createAgentUIRunner(agent, { maxRuns: 20 })` changes it).
- The agent tools go to the agent as AG-UI frontend tools in every run.
- Your own frontend tools in `run({ tools })` are passed along. You handle their calls.
- `agentUIAgUITools()` gives the tool list alone, in AG-UI's `{ name, description, parameters }` shape.
- **Approvals.** AG-UI has no confirmation step of its own. `runner.approvals` is an object: `approvals.list()` gives what waits for a person, and `approvals.subscribe(fn)` tells you when that changes. Answer each item with `respond(true | false)`.
- **Stop.** `runner.stop()` aborts the run (`agent.abortRun()`) and stops the page.

## Anything else: a plain tool list

```ts
import { createToolRunner, openAITools, toolList } from "vite-plugin-react-agent-ui/tools"

const tools = toolList()
const runner = createToolRunner()
const output = await runner.call(name, input, { id: toolCallId, signal })
```

- `toolList()` gives `{ name, description, input_schema }`, the Anthropic Messages API shape.
- `openAITools()` gives `{ type: "function", function: { name, description, parameters } }`.
- `runner.callText` returns the result as a JSON string.
- **Approvals.** `runner.approvals` works as in AG-UI: `approvals.list()` gives what waits, `approvals.subscribe(fn)` tells you when that changes, and you answer each item with `respond(true | false)`.
- **Stop.** `runner.stop()` ends the turn.

## With WebMCP

Each adapter sets the page's approval function. While it's set, steps that come from WebMCP are refused, since no chat call is waiting for them.

[← Back to the README](https://github.com/yoniaiz/vite-plugin-react-agent-ui#readme)
