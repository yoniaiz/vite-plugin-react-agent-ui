import type { AbstractAgent, Message, RunAgentParameters, Tool } from "@ag-ui/client"
import { agentUI, connect, createApprovals, toolText, type AgentUIBridge, type Approvals, type Ask } from "./index.ts"

type AgentLike = Pick<AbstractAgent, "messages" | "addMessage" | "abortRun"> & {
  runAgent(parameters?: RunAgentParameters): Promise<unknown>
}

type AgentUIRunOptions = { bridge?: AgentUIBridge; ask?: Ask; maxRuns?: number }

type ToolCallOf = { id: string; name: string; arguments: string }

const SOURCE = "ag-ui"
const DEFAULT_MAX_RUNS = 10

function agentUIAgUITools(bridge?: AgentUIBridge): Tool[] {
  return agentUI(bridge).tools.map((tool) => ({ name: tool.name, description: tool.description, parameters: tool.inputSchema }))
}

function unanswered(messages: readonly Message[], names: Set<string>): ToolCallOf[] {
  const answered = new Set(messages.flatMap((message) => (message.role === "tool" ? [message.toolCallId] : [])))
  return messages.flatMap((message) =>
    message.role === "assistant"
      ? (message.toolCalls ?? []).flatMap((call) =>
          names.has(call.function.name) && !answered.has(call.id) ? [{ id: call.id, name: call.function.name, arguments: call.function.arguments }] : []
        )
      : []
  )
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text || "{}")
  } catch {
    return text
  }
}

function createAgentUIRunner(agent: AgentLike, options: AgentUIRunOptions = {}) {
  const approvals: Approvals = createApprovals()
  const connection = connect({ source: SOURCE, ask: options.ask ?? approvals.ask, ...(options.bridge ? { bridge: options.bridge } : {}) })
  const maxRuns = options.maxRuns ?? DEFAULT_MAX_RUNS
  let current: AbortController | null = null

  async function run(parameters: RunAgentParameters = {}) {
    const controller = new AbortController()
    current?.abort()
    current = controller
    const ours = agentUIAgUITools(options.bridge)
    const names = new Set(ours.map((tool) => tool.name))
    const tools = [...ours, ...(parameters.tools ?? []).filter((tool) => !names.has(tool.name))]
    try {
      for (let turn = 0; turn < maxRuns && !controller.signal.aborted; turn++) {
        try {
          await agent.runAgent({ ...parameters, tools })
        } catch (error) {
          if (controller.signal.aborted) return
          throw error
        }
        const calls = unanswered(agent.messages, names)
        if (!calls.length || controller.signal.aborted) return
        for (const call of calls) {
          const output = await connection.call(call.name, parsed(call.arguments), { call: call.id, signal: controller.signal })
          if (controller.signal.aborted) return
          agent.addMessage({ id: `${SOURCE}-result-${call.id}`, role: "tool", toolCallId: call.id, content: toolText(output) })
        }
      }
    } finally {
      if (current === controller) current = null
    }
  }

  return {
    approvals,
    run,
    stop() {
      current?.abort()
      current = null
      agent.abortRun()
      connection.stop()
    },
  }
}

export { agentUIAgUITools, createAgentUIRunner }
export type { AgentUIRunOptions }
