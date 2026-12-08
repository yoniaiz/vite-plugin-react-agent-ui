const agent = (window as unknown as { agentUI: { tools: unknown } }).agentUI

const createAgent = () => agent
const agentTools = agent.tools

export { agentTools, createAgent }
