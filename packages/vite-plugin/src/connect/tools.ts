import { agentUI, connect, createApprovals, toolText, type AgentUIBridge, type Ask } from "./index.ts"

type ToolListEntry = { name: string; description: string; input_schema: Record<string, unknown> }
type OpenAIFunctionTool = { type: "function"; function: { name: string; description: string; parameters: Record<string, unknown> } }

const SOURCE = "tools"

function toolList(bridge?: AgentUIBridge): ToolListEntry[] {
  return agentUI(bridge).tools.map((tool) => ({ name: tool.name, description: tool.description, input_schema: tool.inputSchema }))
}

function openAITools(bridge?: AgentUIBridge): OpenAIFunctionTool[] {
  return agentUI(bridge).tools.map((tool) => ({
    type: "function",
    function: { name: tool.name, description: tool.description, parameters: tool.inputSchema },
  }))
}

function createToolRunner(options: { bridge?: AgentUIBridge; ask?: Ask } = {}) {
  const approvals = createApprovals()
  const connection = connect({ source: SOURCE, ask: options.ask ?? approvals.ask, ...(options.bridge ? { bridge: options.bridge } : {}) })
  const call = (name: string, input: unknown, callOptions?: { id?: string; signal?: AbortSignal }) =>
    connection.call(name, typeof input === "string" ? JSON.parse(input || "{}") : input, {
      ...(callOptions?.id ? { call: callOptions.id } : {}),
      ...(callOptions?.signal ? { signal: callOptions.signal } : {}),
    })
  return {
    approvals,
    call,
    callText: async (name: string, input: unknown, callOptions?: { id?: string; signal?: AbortSignal }) =>
      toolText(await call(name, input, callOptions)),
    stop: () => connection.stop(),
  }
}

export { createToolRunner, openAITools, toolList }
export { agentUI, connect, createApprovals, toolText } from "./index.ts"
export type { OpenAIFunctionTool, ToolListEntry }
export type { AgentUIBridge, ApprovalRequest, Approvals, Ask, Connection, PendingApproval, ToolDescription } from "./index.ts"
