import type { LanguageModelV4CallOptions, LanguageModelV4Prompt, LanguageModelV4StreamPart } from "@ai-sdk/provider"
import { simulateReadableStream } from "ai"
import { MockLanguageModelV4 } from "ai/test"
import type { BrainMessage, BrainReply, BrainRequest, BrainTool } from "./brain.ts"

type Think = (request: BrainRequest) => Promise<BrainReply>

const USAGE = {
  inputTokens: { total: 0, noCache: 0, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 0, text: 0, reasoning: undefined },
}

function outputValue(output: unknown): unknown {
  const typed = output as { type?: string; value?: unknown }
  return typed && typeof typed === "object" && "value" in typed ? typed.value : output
}

function brainMessages(prompt: LanguageModelV4Prompt): BrainMessage[] {
  const messages: BrainMessage[] = []
  for (const message of prompt) {
    if (message.role === "system") continue
    if (message.role === "user") {
      messages.push({ role: "user", text: message.content.map((part) => (part.type === "text" ? part.text : "")).join("") })
    } else if (message.role === "assistant") {
      const text = message.content.map((part) => (part.type === "text" ? part.text : "")).join("")
      const calls = message.content.flatMap((part) =>
        part.type === "tool-call" ? [{ id: part.toolCallId, name: part.toolName, input: typeof part.input === "string" ? JSON.parse(part.input) : part.input }] : []
      )
      messages.push({ role: "assistant", ...(text ? { text } : {}), ...(calls.length ? { calls } : {}) })
    } else if (message.role === "tool") {
      const results = message.content.flatMap((part) =>
        part.type === "tool-result" ? [{ id: part.toolCallId, name: part.toolName, output: outputValue(part.output) }] : []
      )
      messages.push({ role: "tool", results })
    }
  }
  return messages
}

function brainTools(options: LanguageModelV4CallOptions): BrainTool[] {
  return (options.tools ?? []).flatMap((tool) =>
    tool.type === "function" ? [{ name: tool.name, description: tool.description ?? "", input_schema: tool.inputSchema as Record<string, unknown> }] : []
  )
}

function brainModel(think: Think, brain: string) {
  return new MockLanguageModelV4({
    doStream: async (options) => {
      const reply = await think({ brain, messages: brainMessages(options.prompt), tools: brainTools(options) })
      const chunks: LanguageModelV4StreamPart[] = []
      if (reply.text) chunks.push({ type: "text-start", id: "t" }, { type: "text-delta", id: "t", delta: reply.text }, { type: "text-end", id: "t" })
      for (const call of reply.calls ?? []) {
        chunks.push({ type: "tool-call", toolCallId: call.id, toolName: call.name, input: JSON.stringify(call.input) })
      }
      chunks.push({
        type: "finish",
        finishReason: { unified: reply.calls?.length ? "tool-calls" : "stop", raw: undefined },
        usage: USAGE,
      } as LanguageModelV4StreamPart)
      return { stream: simulateReadableStream({ chunks }) }
    },
  })
}

export { brainModel }
