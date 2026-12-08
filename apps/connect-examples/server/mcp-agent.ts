import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client"
import { MAX_OUTPUT_TOKENS, SYSTEM } from "../shared/brain.ts"
import { API, openrouterFetch, settings } from "./openrouter.ts"

const MAX_TURNS = 6

async function mcpAgent(url: string, task: string) {
  const client = new Client({ name: "agent-ui-real-model", version: "1.0.0" })
  await client.connect(new StreamableHTTPClientTransport(new URL(url)))
  const { tools } = await client.listTools()
  const messages: Record<string, unknown>[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: task },
  ]
  const send = openrouterFetch("mcp")
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await send(`${API}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: settings().model,
        max_tokens: MAX_OUTPUT_TOKENS,
        messages,
        tools: tools.map((tool) => ({ type: "function", function: { name: tool.name, description: tool.description, parameters: tool.inputSchema } })),
      }),
    })
    const message = (await response.json()).choices?.[0]?.message
    messages.push(message)
    if (!message?.tool_calls?.length) break
    for (const call of message.tool_calls as { id: string; function: { name: string; arguments: string } }[]) {
      const result = await client.callTool({ name: call.function.name, arguments: JSON.parse(call.function.arguments || "{}") })
      const text = (result.content as { type: string; text?: string }[]).map((part) => part.text ?? "").join("")
      messages.push({ role: "tool", tool_call_id: call.id, content: text })
    }
  }
  await client.close()
  return String(messages.at(-1)?.content ?? "")
}

export { mcpAgent }
