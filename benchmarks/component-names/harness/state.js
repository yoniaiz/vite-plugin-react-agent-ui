import { getState } from "/src/store.ts"

const snapshot = () => JSON.parse(JSON.stringify(getState()))

const initial = snapshot()
const answers = []
Object.defineProperty(window, "__saved", { get: () => [{ initial, final: snapshot(), answers }] })

function recorded(agent) {
  const wrapped = { call: (name, input) => agent.call(name, input), tools: agent.tools }
  for (const tool of agent.tools) {
    wrapped[tool.name] = async (input) => {
      const result = await agent[tool.name](input)
      answers.push({ tool: tool.name, input, result })
      return result
    }
  }
  return wrapped
}

const mounted = () => {
  if (!document.querySelector("h1")) return false
  if (new URLSearchParams(location.search).has("agent")) {
    if (!window.agentUI) return false
    window.__agent = recorded(window.agentUI)
    window.__agentTools = window.agentUI.tools
  }
  document.body.dataset.mounted = ""
  return true
}

if (!mounted()) {
  const observer = new MutationObserver(() => mounted() && observer.disconnect())
  observer.observe(document, { subtree: true, childList: true })
}
