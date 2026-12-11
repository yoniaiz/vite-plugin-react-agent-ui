import type { IncomingMessage, ServerResponse } from "node:http"
import type { Message, RunAgentInput } from "@ag-ui/client"
import { createOpenAI } from "@ai-sdk/openai"
import { frontendTools } from "@assistant-ui/react-ai-sdk"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  jsonSchema,
  stepCountIs,
  streamText,
  tool,
  toUIMessageStream,
  type LanguageModel,
  type ModelMessage,
  type ToolSet,
  type UIMessage,
} from "ai"
import type { Connect, Plugin } from "vite"
import { agentUIToolsFrom } from "vite-plugin-react-agent-ui/ai-sdk/server"
import { brainModel } from "../shared/brain-model.ts"
import { MAX_OUTPUT_TOKENS, type BrainRequest } from "../shared/brain.ts"
import { think } from "./brain.ts"
import { API, openrouterFetch, settings, SYSTEM } from "./openrouter.ts"

type AgUIEvent = { type: string } & Record<string, unknown>

const COPILOTKIT_PATH = "/api/copilotkit"
const FORWARDED_HEADERS = ["content-type", "accept"]

async function readBody(request: IncomingMessage) {
  let body = ""
  for await (const chunk of request) body += chunk
  return body
}

async function readJSON(request: IncomingMessage) {
  return JSON.parse((await readBody(request)) || "{}")
}

async function send(response: ServerResponse, web: Response) {
  response.statusCode = web.status
  web.headers.forEach((value, key) => {
    if (key !== "content-encoding" && key !== "content-length") response.setHeader(key, value)
  })
  if (!web.body) return response.end()
  const reader = web.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    response.write(value)
  }
  response.end()
}

function openrouterModel(flow: string): LanguageModel {
  const { key, model } = settings()
  return createOpenRouter({ apiKey: key, compatibility: "strict", fetch: openrouterFetch(flow) }).chat(model)
}

function chatModel(brain: string, flow: string): LanguageModel {
  return brain === "openrouter" ? openrouterModel(flow) : brainModel((request) => think(request, flow), brain)
}

function safeJSON(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function modelMessages(messages: Message[]): ModelMessage[] {
  const names = new Map<string, string>()
  return messages.flatMap((message): ModelMessage[] => {
    const text = typeof message.content === "string" ? message.content : ""
    if (message.role === "user") return [{ role: "user", content: text }]
    if (message.role === "tool") {
      const output = safeJSON(text)
      return [
        {
          role: "tool",
          content: [
            {
              type: "tool-result",
              toolCallId: message.toolCallId,
              toolName: names.get(message.toolCallId) ?? "",
              output: typeof output === "string" ? { type: "text", value: output } : { type: "json", value: output as never },
            },
          ],
        },
      ]
    }
    if (message.role !== "assistant") return []
    const calls = (message.toolCalls ?? []).map((call) => {
      names.set(call.id, call.function.name)
      return { type: "tool-call" as const, toolCallId: call.id, toolName: call.function.name, input: safeJSON(call.function.arguments) }
    })
    return [{ role: "assistant", content: [...(text ? [{ type: "text" as const, text }] : []), ...calls] }]
  })
}

function agUITools(input: RunAgentInput): ToolSet {
  return Object.fromEntries(
    input.tools.map((entry) => [
      entry.name,
      tool({ description: entry.description, inputSchema: jsonSchema((entry.parameters ?? { type: "object" }) as Parameters<typeof jsonSchema>[0]) }),
    ])
  )
}

async function agUIRun(request: IncomingMessage, response: ServerResponse) {
  const input = (await readJSON(request)) as RunAgentInput
  const brain = String((input.forwardedProps as { brain?: string } | undefined)?.brain ?? "mock")
  const base = { threadId: input.threadId, runId: input.runId }
  response.setHeader("content-type", "text/event-stream")
  response.setHeader("cache-control", "no-cache")
  const emit = (event: AgUIEvent) => response.write(`data: ${JSON.stringify(event)}\n\n`)
  emit({ type: "RUN_STARTED", ...base })
  try {
    const result = streamText({
      model: chatModel(brain, "ag-ui"),
      ...(brain === "openrouter" ? { system: SYSTEM, maxOutputTokens: MAX_OUTPUT_TOKENS } : {}),
      messages: modelMessages(input.messages),
      tools: agUITools(input),
      stopWhen: stepCountIs(1),
    })
    let messageId = crypto.randomUUID()
    for await (const part of result.fullStream) {
      if (part.type === "text-start") {
        messageId = crypto.randomUUID()
        emit({ type: "TEXT_MESSAGE_START", messageId, role: "assistant" })
      } else if (part.type === "text-delta" && part.text) emit({ type: "TEXT_MESSAGE_CONTENT", messageId, delta: part.text })
      else if (part.type === "text-end") emit({ type: "TEXT_MESSAGE_END", messageId })
      else if (part.type === "tool-call") {
        emit({ type: "TOOL_CALL_START", toolCallId: part.toolCallId, toolCallName: part.toolName, parentMessageId: messageId })
        emit({ type: "TOOL_CALL_ARGS", toolCallId: part.toolCallId, delta: JSON.stringify(part.input) })
        emit({ type: "TOOL_CALL_END", toolCallId: part.toolCallId })
      } else if (part.type === "error") throw part.error
    }
    emit({ type: "RUN_FINISHED", ...base })
  } catch (error) {
    emit({ type: "RUN_ERROR", message: (error as Error).message })
  }
  response.end()
}

async function openrouterProxy(request: IncomingMessage, response: ServerResponse) {
  const headers = new Headers()
  for (const name of FORWARDED_HEADERS) {
    const value = request.headers[name]
    if (typeof value === "string") headers.set(name, value)
  }
  const raw = request.method === "GET" || request.method === "HEAD" ? undefined : await readBody(request)
  const body = raw ? JSON.stringify({ ...JSON.parse(raw), model: settings().model }) : undefined
  await send(response, await openrouterFetch("ai-sdk-page")(`${API}${request.url}`, { method: request.method ?? "POST", headers, ...(body ? { body } : {}) }))
}

async function copilotKitHandler(): Promise<Connect.NextHandleFunction> {
  process.env.COPILOTKIT_TELEMETRY_DISABLED = "true"
  const { BuiltInAgent, CopilotRuntime, createCopilotRuntimeHandler } = await import("@copilotkit/runtime/v2")
  const { createCopilotNodeHandler } = await import("@copilotkit/runtime/v2/node")
  const { key, model } = settings()
  const language = createOpenAI({ baseURL: `${API}/v1`, apiKey: key, fetch: openrouterFetch("copilotkit") }).chat(model)
  const runtime = new CopilotRuntime({ agents: { default: new BuiltInAgent({ model: language, prompt: SYSTEM, maxOutputTokens: MAX_OUTPUT_TOKENS }) } })
  const handle = createCopilotNodeHandler(createCopilotRuntimeHandler({ runtime, basePath: COPILOTKIT_PATH }))
  return (request, response) => void handle(request, response)
}

function failed(response: ServerResponse, error: unknown) {
  if (!response.headersSent) response.statusCode = 500
  response.end((error as Error).message)
}

function brainServer(): Plugin {
  let copilotKit: Promise<Connect.NextHandleFunction> | null = null
  return {
    name: "connect-examples-brain",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith(COPILOTKIT_PATH)) return next()
        ;(copilotKit ??= copilotKitHandler()).then((handle) => handle(request, response, next), (error) => failed(response, error))
      })
      server.middlewares.use("/api/openrouter", (request, response) => {
        openrouterProxy(request, response).catch((error) => failed(response, error))
      })
      server.middlewares.use("/api/ag-ui", (request, response) => {
        agUIRun(request, response).catch((error) => failed(response, error))
      })
      server.middlewares.use("/api/brain", async (request, response) => {
        try {
          const reply = await think((await readJSON(request)) as BrainRequest, "plain")
          response.setHeader("content-type", "application/json")
          response.end(JSON.stringify(reply))
        } catch (error) {
          failed(response, error)
        }
      })
      for (const route of ["/api/chat", "/api/assistant-chat"]) {
        server.middlewares.use(route, async (request, response) => {
          try {
            const body = await readJSON(request)
            const messages = body.messages as UIMessage[]
            const brain = body.brain ?? "mock"
            const result = streamText({
              model: chatModel(brain, route === "/api/chat" ? "ai-sdk" : "assistant-ui"),
              ...(brain === "openrouter" ? { system: SYSTEM, maxOutputTokens: MAX_OUTPUT_TOKENS } : {}),
              messages: await convertToModelMessages(messages),
              tools: route === "/api/chat" ? agentUIToolsFrom(body) : frontendTools(body.tools ?? {}),
              stopWhen: stepCountIs(1),
            })
            await send(response, createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) }))
          } catch (error) {
            failed(response, error)
          }
        })
      }
    },
  }
}

export { brainServer }
