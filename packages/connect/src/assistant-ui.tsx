import type { Toolkit, ToolCallMessagePartComponent } from "@assistant-ui/react"
import { agentUI, connect, type AgentUIBridge, type ApprovalRequest } from "./index.ts"

type HumanAsk = (payload: unknown) => Promise<unknown>
type ApprovalPayload = { agentUIApproval: ApprovalRequest }

const SOURCE = "assistant-ui"

function isApproval(payload: unknown): payload is ApprovalPayload {
  return !!payload && typeof payload === "object" && "agentUIApproval" in payload
}

const AgentUIToolCall: ToolCallMessagePartComponent = ({ interrupt, resume }) => {
  const payload = interrupt?.payload
  if (!isApproval(payload)) return null
  const request = payload.agentUIApproval
  return (
    <div role="group" aria-label="Approve the agent's step" data-agent-ui-approval="">
      <p>{request.confirm}</p>
      <p>
        {request.do} {request.target}
      </p>
      <button type="button" onClick={() => resume(true)}>
        Allow
      </button>
      <button type="button" onClick={() => resume(false)}>
        Deny
      </button>
    </div>
  )
}

function agentUIToolkit(options: { bridge?: AgentUIBridge; render?: ToolCallMessagePartComponent } = {}): Toolkit {
  const humans = new Map<string, HumanAsk>()
  const connection = connect({
    source: SOURCE,
    ...(options.bridge ? { bridge: options.bridge } : {}),
    ask: (request, call, signal) => {
      const human = call ? humans.get(call) : undefined
      if (!human) return Promise.resolve(false)
      return new Promise<boolean>((resolve) => {
        signal.addEventListener("abort", () => resolve(false), { once: true })
        human({ agentUIApproval: request }).then(
          (answer) => resolve(answer === true),
          () => resolve(false)
        )
      })
    },
  })
  const render = options.render ?? AgentUIToolCall
  return Object.fromEntries(
    agentUI(options.bridge).tools.map((described) => [
      described.name,
      {
        type: "frontend" as const,
        description: described.description,
        parameters: described.inputSchema as never,
        render,
        execute: async (args: Record<string, unknown>, context: { toolCallId: string; abortSignal: AbortSignal; human: HumanAsk }) => {
          humans.set(context.toolCallId, context.human)
          try {
            return await connection.call(described.name, args, { call: context.toolCallId, signal: context.abortSignal })
          } finally {
            humans.delete(context.toolCallId)
          }
        },
      },
    ])
  ) as Toolkit
}

export { AgentUIToolCall, agentUIToolkit }
