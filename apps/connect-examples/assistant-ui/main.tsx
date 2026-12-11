import { AssistantRuntimeProvider, AuiConfig, ComposerPrimitive, MessagePrimitive, ThreadPrimitive, Tools } from "@assistant-ui/react"
import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/react-ai-sdk"
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai"
import { createRoot } from "react-dom/client"
import { agentUIToolkit } from "vite-plugin-react-agent-ui/assistant-ui"
import { brainMode } from "../shared/brain.ts"
import { Settings } from "../shared/Settings.tsx"
import "../shared/styles.css"

const toolkit = agentUIToolkit()
const transport = new AssistantChatTransport({ api: "/api/assistant-chat", body: () => ({ brain: brainMode() }) })

function Message() {
  return (
    <MessagePrimitive.Root className="message">
      <MessagePrimitive.Parts />
    </MessagePrimitive.Root>
  )
}

function Chat() {
  const runtime = useChatRuntime({ transport, sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls })
  return (
    <AssistantRuntimeProvider runtime={runtime} config={AuiConfig({ tools: Tools({ toolkit }) })}>
      <aside className="chat" aria-label="Assistant">
        <ThreadPrimitive.Root>
          <ThreadPrimitive.Viewport>
            <ThreadPrimitive.Messages components={{ UserMessage: Message, AssistantMessage: Message }} />
          </ThreadPrimitive.Viewport>
          <ComposerPrimitive.Root>
            <ComposerPrimitive.Input aria-label="Message to the assistant" />
            <ComposerPrimitive.Send>Send</ComposerPrimitive.Send>
          </ComposerPrimitive.Root>
          <button type="button" onClick={() => runtime.thread.cancelRun()}>
            Stop
          </button>
        </ThreadPrimitive.Root>
      </aside>
    </AssistantRuntimeProvider>
  )
}

createRoot(document.getElementById("root")!).render(
  <>
    <Settings />
    <Chat />
  </>
)
