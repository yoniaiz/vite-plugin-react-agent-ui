import type { Bridge } from "@agent-ui/bridge"

declare global {
  interface Window {
    agentUI?: Bridge
  }
}

function getAgentUI(): Bridge | undefined {
  return typeof window === "undefined" ? undefined : window.agentUI
}

export { getAgentUI }
export type { Bridge }
export type { AgentChange, ApprovalRequest, Approve, PreviewResult, UndoResult } from "@agent-ui/types"
