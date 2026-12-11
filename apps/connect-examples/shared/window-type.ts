import type { AgentUIBridge } from "vite-plugin-react-agent-ui/tools"
import type { Bridge } from "vite-plugin-react-agent-ui/client"

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

const windowHoldsTheBridge: Same<NonNullable<Window["agentUI"]>, Bridge> = true
const connectTakesTheBridge: AgentUIBridge = null as unknown as Bridge

export { connectTakesTheBridge, windowHoldsTheBridge }
