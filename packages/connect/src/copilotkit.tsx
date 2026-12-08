import { useFrontendTools, type ReactFrontendTool } from "@copilotkit/react-core/v2"
import { useMemo, type ComponentType } from "react"
import { agentUI, connect, createApprovals, type AgentUIBridge, type Approvals } from "./index.ts"
import { usePendingApprovals } from "./react.ts"

type RenderProps = { name: string; toolCallId: string; status: string }

const SOURCE = "copilotkit"

function standardJSONSchema(schema: Record<string, unknown>) {
  return {
    "~standard": {
      version: 1,
      vendor: "agent-ui",
      validate: (value: unknown) => ({ value }),
      jsonSchema: { input: () => schema, output: () => schema },
    },
  }
}

function approvalView(approvals: Approvals): ComponentType<RenderProps> {
  return function AgentUIApproval({ toolCallId }) {
    const pending = usePendingApprovals(approvals, toolCallId)
    if (!pending.length) return null
    return (
      <>
        {pending.map((item) => (
          <div key={item.id} role="group" aria-label="Approve the agent's step" data-agent-ui-approval="">
            <p>{item.request.confirm}</p>
            <p>
              {item.request.do} {item.request.target}
            </p>
            <button type="button" onClick={() => item.respond(true)}>
              Allow
            </button>
            <button type="button" onClick={() => item.respond(false)}>
              Deny
            </button>
          </div>
        ))}
      </>
    )
  }
}

function useAgentUITools(options: { bridge?: AgentUIBridge; agentId?: string } = {}) {
  const { bridge, agentId } = options
  const approvals = useMemo(createApprovals, [])
  const connection = useMemo(() => connect({ source: SOURCE, ask: approvals.ask, ...(bridge ? { bridge } : {}) }), [approvals, bridge])
  const tools = useMemo<ReactFrontendTool[]>(() => {
    const render = approvalView(approvals) as ReactFrontendTool["render"]
    return agentUI(bridge).tools.map((described) => ({
      name: described.name,
      description: described.description,
      parameters: standardJSONSchema(described.inputSchema) as ReactFrontendTool["parameters"],
      ...(agentId ? { agentId } : {}),
      render,
      handler: (args, context) =>
        connection.call(described.name, args, {
          call: context.toolCall.id,
          ...(context.signal ? { signal: context.signal } : {}),
        }),
    }))
  }, [approvals, connection, bridge, agentId])
  useFrontendTools(tools, [tools])

  return { approvals: usePendingApprovals(approvals), stop: () => connection.stop() }
}

export { standardJSONSchema, useAgentUITools }
