import type { CallOptions, ToolDescription } from "@agent-ui/types"
import { messageOf } from "./gate"

type ModelContextTool = {
  name: string
  title?: string
  description: string
  inputSchema?: object
  execute: (input: object, options: { signal: AbortSignal }) => Promise<unknown>
  annotations?: { readOnlyHint?: boolean; untrustedContentHint?: boolean; consequentialHint?: boolean }
}

type ModelContext = {
  registerTool(tool: ModelContextTool, options?: { signal?: AbortSignal }): Promise<undefined> | undefined
}

type Caller = {
  tools: readonly ToolDescription[]
  call(name: string, input: unknown, options: CallOptions): Promise<unknown>
}

const SOURCE = "webmcp"
const DOING = new Set(["run", "operate"])
const TITLES: Record<string, string> = {
  run: "Run a task on the page",
  operate: "Operate the page",
  see_screen: "See the screen",
  find: "Find controls",
  see_app: "See the app",
}

function modelContext(): ModelContext | undefined {
  return (globalThis.document as (Document & { modelContext?: ModelContext }) | undefined)?.modelContext
}

function registerWebMCP(caller: Caller): () => void {
  const context = modelContext()
  if (!context || typeof context.registerTool !== "function") return () => {}
  const controller = new AbortController()
  for (const tool of caller.tools) {
    const registered = context.registerTool(
      {
        name: tool.name,
        ...(TITLES[tool.name] ? { title: TITLES[tool.name] } : {}),
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: {
          readOnlyHint: !DOING.has(tool.name),
          untrustedContentHint: true,
          consequentialHint: DOING.has(tool.name),
        },
        execute: async (input, options) => {
          try {
            return await caller.call(tool.name, input, { signal: options?.signal, source: SOURCE })
          } catch (error) {
            return DOING.has(tool.name)
              ? { ok: false, error: { ...(tool.name === "operate" ? { step: 0 } : {}), message: messageOf(error) }, steps: [], values: {} }
              : { error: messageOf(error) }
          }
        },
      },
      { signal: controller.signal }
    )
    Promise.resolve(registered).catch(() => undefined)
  }
  return () => controller.abort()
}

export { modelContext, registerWebMCP, SOURCE as WEBMCP_SOURCE }
