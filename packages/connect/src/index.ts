import type { ApprovalRequest, Approve, ToolDescription } from "@agent-ui/types"

type CallOptions = { signal?: AbortSignal; source?: string }

type AgentUIBridge = {
  readonly tools: readonly ToolDescription[]
  call(name: string, input?: unknown, options?: CallOptions): Promise<unknown>
  setApprover(approve: Approve | null): void
  stop(): void
}

type Ask = (request: ApprovalRequest, call: string | undefined, signal: AbortSignal) => Promise<boolean>

type Connection = {
  bridge: AgentUIBridge
  source: string
  tools(): readonly ToolDescription[]
  has(name: string): boolean
  call(name: string, input: unknown, options?: { call?: string; signal?: AbortSignal }): Promise<unknown>
  stop(): void
}

type PendingApproval = {
  id: number
  call?: string
  request: ApprovalRequest
  respond(yes: boolean): void
}

type Approvals = {
  ask: Ask
  list(): readonly PendingApproval[]
  forCall(call: string): readonly PendingApproval[]
  subscribe(listener: () => void): () => void
}

declare global {
  interface Window {
    agentUI?: unknown
  }
}

const MISSING =
  "No agent tools on this page: window.agentUI is missing. Add agentUI() from @agent-ui/vite-plugin to the Vite config's plugins."
const WEBMCP_SOURCE = "webmcp"

let routed: { asks: Map<string, Ask>; order: Map<string, string[]> } | null = null

function agentUI(bridge?: AgentUIBridge): AgentUIBridge {
  const found = bridge ?? (typeof window === "undefined" ? undefined : (window.agentUI as AgentUIBridge | undefined))
  if (!found || typeof found.call !== "function") throw new Error(MISSING)
  return found
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function route(bridge: AgentUIBridge, source: string, ask: Ask) {
  if (!routed) {
    const state = { asks: new Map<string, Ask>(), order: new Map<string, string[]>() }
    routed = state
    bridge.setApprover((request, { signal }) => {
      const own = state.asks.get(request.source)
      if (!own) return request.source !== WEBMCP_SOURCE && !request.confirm
      if (!request.confirm) return true
      return own(request, state.order.get(request.source)?.[0], signal)
    })
  }
  routed.asks.set(source, ask)
  if (!routed.order.has(source)) routed.order.set(source, [])
  return routed.order.get(source)!
}

function connect(options: { source: string; ask: Ask; bridge?: AgentUIBridge }): Connection {
  const { source, ask } = options
  let order: string[] | null = null
  const bridge = () => agentUI(options.bridge)
  return {
    get bridge() {
      return bridge()
    },
    source,
    tools: () => bridge().tools,
    has: (name) => bridge().tools.some((tool) => tool.name === name),
    async call(name, input, callOptions = {}) {
      const target = bridge()
      order ??= route(target, source, ask)
      const id = callOptions.call ?? `${source}-${Math.random().toString(36).slice(2)}`
      order.push(id)
      try {
        return await target.call(name, input ?? {}, { source, ...(callOptions.signal ? { signal: callOptions.signal } : {}) })
      } catch (error) {
        return { ok: false, error: { message: messageOf(error) } }
      } finally {
        order.splice(order.indexOf(id), 1)
      }
    },
    stop: () => bridge().stop(),
  }
}

function createApprovals(): Approvals {
  let pending: PendingApproval[] = []
  let next = 0
  const listeners = new Set<() => void>()
  const changed = (list: PendingApproval[]) => {
    pending = list
    for (const listener of listeners) listener()
  }
  return {
    ask: (request, call, signal) =>
      new Promise<boolean>((resolve) => {
        const id = ++next
        const settle = (yes: boolean) => {
          signal.removeEventListener("abort", abort)
          changed(pending.filter((item) => item.id !== id))
          resolve(yes)
        }
        const abort = () => settle(false)
        if (signal.aborted) return resolve(false)
        signal.addEventListener("abort", abort, { once: true })
        changed([...pending, { id, ...(call ? { call } : {}), request, respond: settle }])
      }),
    list: () => pending,
    forCall: (call) => pending.filter((item) => item.call === call),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

function toolText(result: unknown) {
  return typeof result === "string" ? result : JSON.stringify(result)
}

export { agentUI, connect, createApprovals, toolText }
export type { AgentUIBridge, Approvals, Ask, Connection, PendingApproval }
export type { ApprovalRequest, ToolDescription } from "@agent-ui/types"
