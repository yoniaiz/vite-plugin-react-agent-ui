import { HttpAgent, type Message } from "@ag-ui/client"
import { useEffect, useState, useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"
import { createAgentUIRunner } from "vite-plugin-react-agent-ui/ag-ui"
import { brainMode } from "../shared/brain.ts"
import { Composer } from "../shared/Composer.tsx"
import { Settings } from "../shared/Settings.tsx"
import "../shared/styles.css"

const agent = new HttpAgent({ url: "/api/ag-ui" })
const runner = createAgentUIRunner(agent)

function line(message: Message) {
  if (message.role === "tool") return `tool result: ${message.content.slice(0, 300)}`
  if (message.role === "assistant") {
    const calls = (message.toolCalls ?? []).map((call) => `calls ${call.function.name}`).join(", ")
    return [message.content, calls].filter(Boolean).join(" ")
  }
  return typeof message.content === "string" ? message.content : ""
}

function Chat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [busy, setBusy] = useState(false)
  const approvals = useSyncExternalStore(runner.approvals.subscribe, runner.approvals.list)

  useEffect(() => agent.subscribe({ onMessagesChanged: ({ messages }) => setMessages([...messages]) }).unsubscribe, [])

  async function send(text: string) {
    agent.addMessage({ id: crypto.randomUUID(), role: "user", content: text })
    setMessages([...agent.messages])
    setBusy(true)
    try {
      await runner.run({ forwardedProps: { brain: brainMode() } })
    } finally {
      setMessages([...agent.messages])
      setBusy(false)
    }
  }

  return (
    <aside className="chat" aria-label="Assistant">
      {messages.map((message) => (
        <div key={message.id} className="message" data-role={message.role}>
          {line(message)}
        </div>
      ))}
      {approvals.map((item) => (
        <div key={item.id} role="group" aria-label="Approve the agent's step">
          <p>{item.request.confirm}</p>
          <button onClick={() => item.respond(true)}>Allow</button>
          <button onClick={() => item.respond(false)}>Deny</button>
        </div>
      ))}
      <Composer busy={busy} onSend={send} onStop={runner.stop} />
    </aside>
  )
}

createRoot(document.getElementById("root")!).render(
  <>
    <Settings />
    <Chat />
  </>
)
