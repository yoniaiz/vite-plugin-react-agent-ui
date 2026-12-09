import { simulateReadableStream } from "ai"
import { MockLanguageModelV4 } from "ai/test"
import { PROMPTS } from "../src/prompts.ts"

type Prompt = Parameters<MockLanguageModelV4["doStream"]>[0]["prompt"]
type StreamResult = Awaited<ReturnType<MockLanguageModelV4["doStream"]>>
type Part = StreamResult["stream"] extends ReadableStream<infer P> ? P : never

const SCRIPTS: Record<string, string> = {
  [PROMPTS.start[0]]: [
    'await go("/orders")',
    'await press("1058 > Refund")',
    'await go("/profile")',
    'await toggle("Newsletter", false)',
    'await press("Save profile")',
  ].join("\n"),
  [PROMPTS.profile[0]]: ['await fill("Name", "Ada Lovelace")', 'await choose("Country", "Germany")', 'await press("Save profile")'].join("\n"),
  [PROMPTS.checkout[0]]: [
    'await fill("Full name", "Grace Hopper")',
    'await fill("Phone", "+44 20 7946 0958")',
    'await fill("Street", "1 Main Street")',
    'await fill("City", "London")',
    'await fill("Delivery date", "24/12/2026")',
    'await choose("Delivery options", "Gift wrap")',
    'await toggle("Billing address is different", true)',
    'await fill("Billing name", "Hopper Labs")',
    'await fill("Billing street", "5 Navy Road")',
    'await fill("Billing city", "Oxford")',
    'await press("Place order")',
  ].join("\n"),
  [PROMPTS.settings[0]]: ['await toggle("Debug logging", true)', 'await choose("Log level", "Verbose")'].join("\n"),
  [PROMPTS.orders[0]]: 'await press("1003 > Delete order")',
  [PROMPTS.payment[0]]: [
    'await fill("Name on card", "Ada Lovelace")',
    'await fill("Card number", "4242 4242 4242 4242")',
    'await fill("Expiry (MM/YY)", "12/29")',
    'await fill("CVC", "123")',
    'await press("Save payment details")',
  ].join("\n"),
  [PROMPTS.projects[0]]: 'await press("Office move > Archive")',
  [PROMPTS.board[0]]: 'await drag("Write docs", "Done")',
  [PROMPTS.display[0]]: ['await fill("Volume", "70")', 'await choose("Theme", "Dark")'].join("\n"),
  [PROMPTS.embeds[0]]: ['await press("4 stars")', 'await fill("Review title", "Great value")', 'await press("Post review")'].join("\n"),
  [PROMPTS.embeds[1]]: ['await toggle("Newsletter", true)', 'await toggle("Product updates", true)', 'await press("Save preferences")'].join("\n"),
}

const USAGE = {
  inputTokens: { total: 0, noCache: 0, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 0, text: 0, reasoning: undefined },
}

function textOf(content: unknown) {
  if (typeof content === "string") return content
  if (!Array.isArray(content)) return ""
  return content.map((part) => (part && part.type === "text" ? part.text : "")).join("")
}

function reply(prompt: Prompt): { text?: string; script?: string } {
  const last = prompt.at(-1)
  if (!last) return { text: "Hello." }
  if (last.role === "tool") {
    const output = last.content.find((part) => part.type === "tool-result")?.output as { value?: { ok?: boolean; error?: { message?: string } } } | undefined
    const result = output?.value
    return { text: result && result.ok === false ? `That did not work: ${result.error?.message ?? "unknown error"}` : "Done." }
  }
  const script = SCRIPTS[textOf(last.content).trim()]
  return script ? { script } : { text: "The mock model only knows the first suggested prompt of each page." }
}

function mockModel() {
  let calls = 0
  return new MockLanguageModelV4({
    doStream: async (options) => {
      const { text, script } = reply(options.prompt)
      const chunks: Part[] = []
      if (text) chunks.push({ type: "text-start", id: "t" }, { type: "text-delta", id: "t", delta: text }, { type: "text-end", id: "t" })
      if (script) chunks.push({ type: "tool-call", toolCallId: `mock-${++calls}-${Date.now()}`, toolName: "run", input: JSON.stringify({ script }) })
      chunks.push({ type: "finish", finishReason: { unified: script ? "tool-calls" : "stop", raw: undefined }, usage: USAGE })
      return { stream: simulateReadableStream({ chunks }) }
    },
  })
}

export { mockModel }
