import type {} from "./client"

type CallMessage = { id: string; name: string; input?: unknown }

const SOURCE = "mcp"
const TAB = crypto.randomUUID()
const running = new Map<string, AbortController>()
const hot = import.meta.hot

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function hello() {
  hot?.send("agent-ui:mcp-tab", {
    tab: TAB,
    url: location.href,
    title: document.title,
    focused: document.hasFocus(),
    visible: document.visibilityState === "visible",
    tools: window.agentUI?.tools ?? null,
  })
}

async function call({ id, name, input }: CallMessage) {
  const controller = new AbortController()
  running.set(id, controller)
  try {
    const bridge = window.agentUI
    if (!bridge) throw new Error("window.agentUI is missing on this page")
    const result = await bridge.call(name, input ?? {}, { source: SOURCE, signal: controller.signal })
    hot?.send("agent-ui:mcp-result", { id, tab: TAB, result })
  } catch (error) {
    hot?.send("agent-ui:mcp-result", { id, tab: TAB, error: messageOf(error) })
  } finally {
    running.delete(id)
  }
}

if (hot) {
  hot.on("agent-ui:mcp-call", (message: CallMessage) => void call(message))
  hot.on("agent-ui:mcp-stop", ({ id }: { id: string }) => running.get(id)?.abort())
  hot.on("agent-ui:mcp-hello", hello)
  hot.on("vite:ws:connect", hello)
  for (const event of ["focus", "blur", "pageshow"]) window.addEventListener(event, hello)
  document.addEventListener("visibilitychange", hello)
  hello()
}
