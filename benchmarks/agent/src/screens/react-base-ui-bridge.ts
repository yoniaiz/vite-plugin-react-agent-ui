import { createBridge, stepsTools } from "@agent-ui/bridge"
import { mount as mountScreen } from "./react-base-ui"

function mount(root: HTMLElement) {
  const bridge = createBridge()
  Object.assign(window, { __agent: bridge, __agentTools: stepsTools })
  mountScreen(root)
}

export { mount }
