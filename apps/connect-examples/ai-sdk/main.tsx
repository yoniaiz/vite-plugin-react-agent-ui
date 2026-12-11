import { DefaultChatTransport } from "ai"
import { createRoot } from "react-dom/client"
import { agentUIBody, useAgentUIChat } from "vite-plugin-react-agent-ui/ai-sdk"
import { Composer } from "../shared/Composer.tsx"
import { Settings } from "../shared/Settings.tsx"
import { brainMode } from "../shared/brain.ts"
import "../shared/styles.css"

const transport = new DefaultChatTransport({ api: "/api/chat", body: () => ({ ...agentUIBody(), brain: brainMode() }) })

function Chat() {
  const chat = useAgentUIChat({ transport })
  return (
    <aside className="chat" aria-label="Assistant">
      {chat.messages.map((message) => (
        <div key={message.id} className="message" data-role={message.role}>
          {message.parts.map((part, index) => {
            if (part.type === "text") return <span key={index}>{part.text}</span>
            if (part.type !== "dynamic-tool" && !part.type.startsWith("tool-")) return null
            const call = part as { toolCallId: string; state: string; output?: unknown; errorText?: string }
            return (
              <div key={index} data-tool-state={call.state}>
                tool {part.type.replace(/^tool-/, "")}: {call.state}
                {chat.approvals
                  .filter((item) => item.call === call.toolCallId)
                  .map((item) => (
                    <div key={item.id} role="group" aria-label="Approve the agent's step">
                      <p>{item.request.confirm}</p>
                      <button onClick={() => item.respond(true)}>Allow</button>
                      <button onClick={() => item.respond(false)}>Deny</button>
                    </div>
                  ))}
              </div>
            )
          })}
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
