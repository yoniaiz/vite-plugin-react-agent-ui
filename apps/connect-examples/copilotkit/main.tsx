import { AbstractAgent, EventType, type BaseEvent, type Message, type RunAgentInput } from "@ag-ui/client"
import { CopilotChat, CopilotKitProvider, useAgent, useCopilotKit } from "@copilotkit/react-core/v2"
import "@copilotkit/react-core/v2/styles.css"
import { createRoot } from "react-dom/client"
import { Observable } from "rxjs"
import { useAgentUITools } from "vite-plugin-react-agent-ui/copilotkit"
import { askBrain, brainMode, type BrainMessage } from "../shared/brain.ts"
import { Settings } from "../shared/Settings.tsx"
import "../shared/styles.css"

function brainMessages(messages: Message[]): BrainMessage[] {
  const names = new Map<string, string>()
  for (const message of messages) if (message.role === "assistant") for (const call of message.toolCalls ?? []) names.set(call.id, call.function.name)
  return messages.flatMap((message): BrainMessage[] => {
    const text = typeof message.content === "string" ? message.content : ""
    if (message.role === "user") return [{ role: "user", text }]
    if (message.role === "tool") return [{ role: "tool", results: [{ id: message.toolCallId, name: names.get(message.toolCallId) ?? "", output: safeJSON(text) }] }]
    if (message.role !== "assistant") return []
    const calls = (message.toolCalls ?? []).map((call) => ({ id: call.id, name: call.function.name, input: safeJSON(call.function.arguments) }))
    return [{ role: "assistant", ...(text ? { text } : {}), ...(calls.length ? { calls } : {}) }]
  })
}

function safeJSON(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

class BrainAgent extends AbstractAgent {
  run(input: RunAgentInput): Observable<BaseEvent> {
    return new Observable<BaseEvent>((subscriber) => {
      const base = { threadId: input.threadId, runId: input.runId }
      subscriber.next({ type: EventType.RUN_STARTED, ...base } as BaseEvent)
      askBrain({
        brain: brainMode(),
        messages: brainMessages(input.messages),
        tools: input.tools.map((tool) => ({ name: tool.name, description: tool.description, input_schema: tool.parameters })),
      }).then(
        (reply) => {
          const messageId = crypto.randomUUID()
          if (reply.text) {
            subscriber.next({ type: EventType.TEXT_MESSAGE_START, messageId, role: "assistant" } as BaseEvent)
            subscriber.next({ type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: reply.text } as BaseEvent)
            subscriber.next({ type: EventType.TEXT_MESSAGE_END, messageId } as BaseEvent)
          }
          for (const call of reply.calls ?? []) {
            subscriber.next({ type: EventType.TOOL_CALL_START, toolCallId: call.id, toolCallName: call.name, parentMessageId: messageId } as BaseEvent)
            subscriber.next({ type: EventType.TOOL_CALL_ARGS, toolCallId: call.id, delta: JSON.stringify(call.input) } as BaseEvent)
            subscriber.next({ type: EventType.TOOL_CALL_END, toolCallId: call.id } as BaseEvent)
          }
          subscriber.next({ type: EventType.RUN_FINISHED, ...base } as BaseEvent)
          subscriber.complete()
        },
        (error) => subscriber.error(error)
      )
    })
  }
}

function Tools() {
  useAgentUITools()
  const { agent } = useAgent()
  const { copilotkit } = useCopilotKit()
  return (
    <button type="button" onClick={() => copilotkit.stopAgent({ agent: agent as never })}>
      Stop
    </button>
  )
}

const provider = brainMode() === "openrouter" ? { runtimeUrl: "/api/copilotkit" } : { agents__unsafe_dev_only: { default: new BrainAgent() as never } }

createRoot(document.getElementById("root")!).render(
  <CopilotKitProvider {...provider}>
    <Settings />
    <aside className="chat" aria-label="Assistant">
      <Tools />
      <CopilotChat />
    </aside>
  </CopilotKitProvider>
)
