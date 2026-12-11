import { useChat, type UseChatOptions } from "@ai-sdk/react"
import { jsonSchema, lastAssistantMessageIsCompleteWithToolCalls, tool, type ToolSet, type UIMessage } from "ai"
import { useMemo, useRef } from "react"
import { agentUI, connect, createApprovals, type AgentUIBridge, type Ask } from "./index.ts"
import { usePendingApprovals } from "./react.ts"
import { toolList } from "./tools.ts"

const SOURCE = "ai-sdk"
const BODY_KEY = "agentUITools"

function agentUIBody(bridge?: AgentUIBridge) {
  return { [BODY_KEY]: toolList(bridge) }
}

function createAgentUITools(options: { bridge?: AgentUIBridge; ask?: Ask } = {}) {
  const approvals = createApprovals()
  const connection = connect({ source: `${SOURCE}-page`, ask: options.ask ?? approvals.ask, ...(options.bridge ? { bridge: options.bridge } : {}) })
  const tools: ToolSet = Object.fromEntries(
    agentUI(options.bridge).tools.map((described) => [
      described.name,
      tool({
        description: described.description,
        inputSchema: jsonSchema(described.inputSchema as Parameters<typeof jsonSchema>[0]),
        execute: (input: unknown, { toolCallId, abortSignal }: { toolCallId: string; abortSignal?: AbortSignal }) =>
          connection.call(described.name, input, { call: toolCallId, ...(abortSignal ? { signal: abortSignal } : {}) }),
      }),
    ])
  )
  return { tools, approvals, stop: () => connection.stop() }
}

function agentUITools(options: { bridge?: AgentUIBridge } = {}): ToolSet {
  return createAgentUITools(options).tools
}

function useAgentUIChat<MESSAGE extends UIMessage = UIMessage>(options: Exclude<UseChatOptions<MESSAGE>, { chat: unknown }> & { bridge?: AgentUIBridge } = {}) {
  const { bridge, ...chatOptions } = options
  const approvals = useMemo(createApprovals, [])
  const connection = useMemo(() => connect({ source: SOURCE, ask: approvals.ask, ...(bridge ? { bridge } : {}) }), [approvals, bridge])
  const stopped = useRef(false)
  const chatRef = useRef<ReturnType<typeof useChat<MESSAGE>> | null>(null)

  const chat = useChat<MESSAGE>({
    ...chatOptions,
    sendAutomaticallyWhen: (state) =>
      !stopped.current && (chatOptions.sendAutomaticallyWhen ?? lastAssistantMessageIsCompleteWithToolCalls)(state),
    onToolCall(event) {
      const { toolCall } = event
      if (!connection.has(toolCall.toolName)) return chatOptions.onToolCall?.(event)
      void connection.call(toolCall.toolName, toolCall.input, { call: toolCall.toolCallId }).then((output) =>
        chatRef.current?.addToolOutput({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output } as never)
      )
    },
  })
  chatRef.current = chat

  const pending = usePendingApprovals(approvals)

  return {
    ...chat,
    sendMessage: ((...args: Parameters<typeof chat.sendMessage>) => {
      stopped.current = false
      return chat.sendMessage(...args)
    }) as typeof chat.sendMessage,
    stop: async () => {
      stopped.current = true
      connection.stop()
      await chat.stop()
    },
    approvals: pending,
  }
}

export { agentUIBody, agentUITools, createAgentUITools, useAgentUIChat }
export type { PendingApproval } from "./index.ts"
