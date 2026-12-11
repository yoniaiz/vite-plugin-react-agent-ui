import { useChat } from "@ai-sdk/react"
import { DirectChatTransport, stepCountIs, ToolLoopAgent } from "ai"
import { useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"
import { createAgentUITools } from "vite-plugin-react-agent-ui/ai-sdk"
import { brainModel } from "../shared/brain-model.ts"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { askBrain, brainMode, MAX_OUTPUT_TOKENS, SYSTEM } from "../shared/brain.ts"
import { Composer } from "../shared/Composer.tsx"
import { Settings } from "../shared/Settings.tsx"
import "../shared/styles.css"

const PROXY = `${location.origin}/api/openrouter/v1`

const model =
  brainMode() === "openrouter"
    ? createOpenRouter({ baseURL: PROXY, apiKey: "set-by-the-dev-server", compatibility: "strict" }).chat("set-by-the-dev-server")
    : brainModel(askBrain, brainMode())
const { tools, approvals } = createAgentUITools()
const agent = new ToolLoopAgent({ model, instructions: SYSTEM, maxOutputTokens: MAX_OUTPUT_TOKENS, tools, stopWhen: stepCountIs(5) })
const transport = new DirectChatTransport({ agent })

function Chat() {
  const chat = useChat({ transport })
  const waiting = useSyncExternalStore(approvals.subscribe, approvals.list)
  return (
    <aside className="chat" aria-label="Assistant">
      {chat.messages.map((message) => (
        <div key={message.id} className="message" data-role={message.role}>
          {message.parts.map((part, index) =>
            part.type === "text" ? (
              <span key={index}>{part.text}</span>
            ) : part.type.startsWith("tool-") ? (
              <div key={index} data-tool-state={(part as { state: string }).state}>
                tool {part.type.slice(5)}: {(part as { state: string }).state}
              </div>
            ) : null
          )}
        </div>
      ))}
      {waiting.map((item) => (
        <div key={item.id} role="group" aria-label="Approve the agent's step">
          <p>{item.request.confirm}</p>
          <button onClick={() => item.respond(true)}>Allow</button>
          <button onClick={() => item.respond(false)}>Deny</button>
        </div>
      ))}
      <Composer busy={chat.status !== "ready"} onSend={(text) => chat.sendMessage({ text })} onStop={() => chat.stop()} />
    </aside>
  )
}

createRoot(document.getElementById("root")!).render(
  <>
    <Settings />
    <Chat />
  </>
)
