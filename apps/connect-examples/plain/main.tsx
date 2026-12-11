import { useState, useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"
import { createToolRunner, toolList } from "vite-plugin-react-agent-ui/tools"
import { askBrain, brainMode, type BrainMessage } from "../shared/brain.ts"
import { Composer } from "../shared/Composer.tsx"
import { Settings } from "../shared/Settings.tsx"
import "../shared/styles.css"

const MAX_TURNS = 6
const runner = createToolRunner()

function Chat() {
  const [log, setLog] = useState<BrainMessage[]>([])
  const [busy, setBusy] = useState(false)
  const approvals = useSyncExternalStore(runner.approvals.subscribe, runner.approvals.list)

  async function send(text: string) {
    setBusy(true)
    let messages: BrainMessage[] = [...log, { role: "user", text }]
    setLog(messages)
    try {
      for (let turn = 0; turn < MAX_TURNS; turn++) {
        const reply = await askBrain({ brain: brainMode(), messages, tools: toolList() })
        messages = [...messages, { role: "assistant", ...(reply.text ? { text: reply.text } : {}), ...(reply.calls ? { calls: reply.calls } : {}) }]
        setLog(messages)
        if (!reply.calls?.length) break
        const results = []
        for (const call of reply.calls) results.push({ id: call.id, name: call.name, output: await runner.call(call.name, call.input, { id: call.id }) })
        messages = [...messages, { role: "tool", results }]
        setLog(messages)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <aside className="chat" aria-label="Assistant">
      {log.map((message, index) => (
        <div key={index} className="message" data-role={message.role}>
          {message.role === "tool" ? `tool results: ${JSON.stringify(message.results).slice(0, 300)}` : message.role === "assistant" ? (message.text ?? `calls ${message.calls?.map((call) => call.name).join(", ")}`) : message.text}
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
