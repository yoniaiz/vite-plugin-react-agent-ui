# @agent-ui/connect

Thin adapters from the page's agent tools (`window.agentUI`, put there by `agentUI()` in the Vite config) to the tool format of agent libraries, and how coding agents reach the same tools over MCP. Tool names, descriptions and JSON schemas pass through unchanged, and every call runs in the page. The package never calls a model.

What every adapter does the same way:

- **Stop.** The library's own stop (or abort signal) reaches the bridge, so a waiting approval ends with the turn.
- **Needs a person.** A step on a control marked `data-agent-confirm` is shown in the chat with the app's sentence and Allow / Deny. Unmarked steps run without asking. The adapter sets the page's approval function; steps that come from WebMCP are refused while it is set, since no chat call is waiting for them.

Example apps for each section: `apps/connect-examples/<name>/main.tsx`.

## Vercel AI SDK (`ai` 7, `@ai-sdk/react` 4)

The model runs on your server and the tools run in the browser: keys stay on the server.

```tsx
import { agentUIBody, useAgentUIChat } from "@agent-ui/connect/ai-sdk"
import { DefaultChatTransport } from "ai"

const transport = new DefaultChatTransport({ api: "/api/chat", body: agentUIBody })
const chat = useAgentUIChat({ transport })
```

```ts
import { agentUIToolsFrom } from "@agent-ui/connect/ai-sdk/server"

const body = await request.json()
const result = streamText({ model, messages: await convertToModelMessages(body.messages), tools: agentUIToolsFrom(body) })
```

`useAgentUIChat` is `useChat` with the tools wired: `onToolCall`, `addToolOutput`, sending again when the results are in, and `stop()` that also stops the page. AI SDK has no confirmation step for tools that run in the browser, so `chat.approvals` lists what waits for a person. Show each one by its `call` (the tool call id) with `respond(true | false)`.

An agent that runs in the page itself (`DirectChatTransport`, `ToolLoopAgent`, `generateText`):

```ts
import { agentUITools } from "@agent-ui/connect/ai-sdk"

const agent = new ToolLoopAgent({ model, tools: agentUITools() })
```

## assistant-ui (`@assistant-ui/react` 0.15)

```tsx
import { agentUIToolkit } from "@agent-ui/connect/assistant-ui"

const toolkit = agentUIToolkit()
const runtime = useChatRuntime({ transport, sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls })

<AssistantRuntimeProvider runtime={runtime} config={AuiConfig({ tools: Tools({ toolkit }) })}>
```

Server: `tools: frontendTools(body.tools)` from `@assistant-ui/react-ai-sdk`, as for any assistant-ui frontend tool. A step that needs a person pauses the tool through assistant-ui's own `human()`. The default tool UI shows the request with Allow / Deny; pass `agentUIToolkit({ render })` for your own. The local runtime (`useLocalRuntime`) doesn't run frontend tools, so use a runtime that does, such as `useChatRuntime`. While a tool waits, the composer's cancel button is off; `runtime.thread.cancelRun()` stops it.

## CopilotKit (`@copilotkit/react-core` 1.91, v2 API)

```tsx
import { useAgentUITools } from "@agent-ui/connect/copilotkit"

function AgentTools() {
  useAgentUITools()
  return null
}

<CopilotKitProvider runtimeUrl="/api/copilotkit">
  <AgentTools />
  <CopilotChat />
</CopilotKitProvider>
```

The tools are CopilotKit frontend tools (`useFrontendTools`), and their schemas pass through as Standard JSON Schema. A step that needs a person is shown in the tool call's render in the chat. While a tool runs, CopilotChat shows no stop button; `copilotkit.stopAgent({ agent })` stops it, and so does `stop()` from the hook.

Server (`@copilotkit/runtime` 1.91, v2 API): a `CopilotRuntime` with any agent that takes client tools, such as `BuiltInAgent`. Nothing about the page's tools goes on the server: the page sends them with every run, and the runtime hands each call back to the page.

```ts
import { BuiltInAgent, CopilotRuntime, createCopilotRuntimeHandler } from "@copilotkit/runtime/v2"
import { createCopilotNodeHandler } from "@copilotkit/runtime/v2/node"
import { createOpenAI } from "@ai-sdk/openai"

const model = createOpenAI({ apiKey: process.env.OPENAI_API_KEY }).chat(process.env.OPENAI_MODEL!)
const runtime = new CopilotRuntime({ agents: { default: new BuiltInAgent({ model }) } })
const handle = createCopilotNodeHandler(createCopilotRuntimeHandler({ runtime, basePath: "/api/copilotkit" }))
```

- Mount `handle(request, response)` for every path under `/api/copilotkit` in Node, Connect or Express. The page uses `/info` and `/agent/<name>/run` under it. `apps/connect-examples/server/plugin.ts` does this in a Vite dev server, with OpenRouter as the model.
- CopilotChat ignores Enter and keeps its Send button disabled until the runtime's `/info` has answered. A message typed earlier stays in the box, unsent. Scripts that drive the chat should wait for Send to be enabled.
- At startup the runtime logs that listing and clearing threads need `identifyUser`. That is about CopilotKit's thread list, not tools: runs work without it. Pass `identifyUser` when your app lists threads.

## AG-UI (`@ag-ui/client` 1.0)

For any agent served over AG-UI, the protocol LangGraph, Mastra and others speak, or your own. The page's tools go to the agent as AG-UI frontend tools in every run, and their calls run in the page.

```ts
import { createAgentUIRunner } from "@agent-ui/connect/ag-ui"
import { HttpAgent } from "@ag-ui/client"

const agent = new HttpAgent({ url: "/api/agent" })
const runner = createAgentUIRunner(agent)

agent.addMessage({ id: crypto.randomUUID(), role: "user", content: text })
await runner.run()
```

`runner.run(parameters?)` runs the agent with the tools, runs each tool call it ends with in the page, adds the result as a tool message and runs it again, until a run ends without one of these calls (at most 10 runs; `maxRuns` changes it). Your own frontend tools in `parameters.tools` are passed along, and their calls are left to you. `runner.stop()` aborts the run (`agent.abortRun()`) and stops the page. AG-UI has no confirmation step of its own, so `runner.approvals` lists what waits for a person: show each with `respond(true | false)`. `agentUIAgUITools()` gives the tool list alone, in AG-UI's `{ name, description, parameters }` shape.

## Anything else: a plain tool list

```ts
import { createToolRunner, openAITools, toolList } from "@agent-ui/connect/tools"

const tools = toolList()
const runner = createToolRunner()
const output = await runner.call(name, input, { id: toolCallId, signal })
```

`toolList()` gives `{ name, description, input_schema }` (Anthropic Messages API shape). `openAITools()` gives `{ type: "function", function: { name, description, parameters } }`. `runner.callText` returns the result as a JSON string, `runner.approvals` lists what waits for a person, and `runner.stop()` ends the turn.

## Coding agents: the MCP endpoint in the dev server

`vite dev` serves an MCP endpoint (Streamable HTTP) at `/__agent-ui/mcp`, printed under the dev server's URLs. Its tools are the page's tools. Each call is sent to an open browser tab of the app and runs there with `source: "mcp"`. Nothing to install in the app, and nothing of it is in a production build.

Claude Code:

```bash
claude mcp add --transport http agent-ui http://localhost:5173/__agent-ui/mcp
```

With `--scope project` the server goes in the project's `.mcp.json` for the team, and Claude Code asks once to approve it. Any other MCP client takes the same URL as a Streamable HTTP server.

- **A tab must be open.** The call goes to the focused tab, else a visible one, else the last one that reported. With no tab open, a call answers with the address to open. The tool list is the open tab's list, or the last list a tab reported, which is kept in Vite's cache folder.
- **Stop.** Cancelling the MCP request stops the call in the page. A tab that closes or reloads during a call ends it with an error.
- **Needs a person.** A step on a control marked `data-agent-confirm` is refused with "needs a person" and the app's sentence, so the agent asks the developer to do it in the browser. An approval function the app sets itself is asked instead, with `source: "mcp"`.
- **Who may call.** Only localhost and the dev server's `server.allowedHosts`, and no request from another site's page (`Origin` must match the host).
- **Off:** `agentUI({ mcp: false })`.

## Browser agents

- **WebMCP.** The bridge registers the same tools with `document.modelContext` once the app sets an approval function (`window.agentUI.setApprover(fn)`). Chrome's origin trial covers Chrome 149 to 156; locally, start Chrome with `--enable-features=WebMCP`.
- **Agents that only drive the browser** find the tools through the skill in `skills/agent-ui/SKILL.md`. The plugin also puts `<meta name="agent-ui">` and an `llms.txt` entry on the page, unless the app has its own `llms.txt`.
