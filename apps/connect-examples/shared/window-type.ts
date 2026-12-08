import type { AgentUIBridge } from "@agent-ui/connect"
import type { Bridge } from "@agent-ui/vite-plugin/client"

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

const windowHoldsTheBridge: Same<NonNullable<Window["agentUI"]>, Bridge> = true
const connectTakesTheBridge: AgentUIBridge = null as unknown as Bridge

export { connectTakesTheBridge, windowHoldsTheBridge }
