import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { loadEnv } from "vite"
import { SYSTEM } from "../shared/brain.ts"

type Spend = { at: string; flow: string; model: string; cost: number; prompt: number; completion: number; tools: string[] }

const API = "https://openrouter.ai/api"
const REPO = path.resolve(import.meta.dirname, "..", "..", "..")
const SPEND_LOG = process.env.CONNECT_SPEND_LOG ?? path.join(import.meta.dirname, "..", "test-output", "spend.jsonl")
const SPEND_LIMIT_USD = Number(process.env.CONNECT_SPEND_LIMIT ?? 2.5)

function settings() {
  const env = loadEnv("development", REPO, "OPENROUTER_")
  const key = env.OPENROUTER_API_KEY
  const model = env.OPENROUTER_MODEL
  if (!key || !model) throw new Error("OPENROUTER_API_KEY and OPENROUTER_MODEL must be set in the repository's .env")
  return { key, model }
}

function spent(): number {
  if (!existsSync(SPEND_LOG)) return 0
  return readFileSync(SPEND_LOG, "utf8")
    .split("\n")
    .filter(Boolean)
    .reduce((sum, line) => sum + (Number((JSON.parse(line) as Partial<Spend>).cost) || 0), 0)
}

function record(entry: Spend) {
  mkdirSync(path.dirname(SPEND_LOG), { recursive: true })
  appendFileSync(SPEND_LOG, `${JSON.stringify(entry)}\n`)
}

function withUsage(body: BodyInit | null | undefined): BodyInit | null | undefined {
  if (typeof body !== "string") return body
  try {
    const parsed = JSON.parse(body)
    return JSON.stringify({ ...parsed, usage: { include: true } })
  } catch {
    return body
  }
}

function note(flow: string, payload: Record<string, any>, tools: string[]) {
  const usage = payload.usage
  if (!usage) return false
  record({
    at: new Date().toISOString(),
    flow,
    model: String(payload.model ?? ""),
    cost: Number(usage.cost ?? 0),
    prompt: Number(usage.prompt_tokens ?? 0),
    completion: Number(usage.completion_tokens ?? 0),
    tools,
  })
  return true
}

function toolNames(payload: Record<string, any>): string[] {
  return (payload.choices ?? []).flatMap((choice: any) =>
    [...(choice.message?.tool_calls ?? []), ...(choice.delta?.tool_calls ?? [])].flatMap((call: any) => (call.function?.name ? [call.function.name] : []))
  )
}

async function watchStream(flow: string, body: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder()
  const tools: string[] = []
  let buffer = ""
  const reader = body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let end
    while ((end = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, end).trim()
      buffer = buffer.slice(end + 1)
      if (!line.startsWith("data:") || line === "data: [DONE]") continue
      try {
        const payload = JSON.parse(line.slice(5))
        tools.push(...toolNames(payload))
        note(flow, payload, tools)
      } catch {}
    }
  }
}

function openrouterFetch(flow: string): typeof fetch {
  return async (input, init = {}) => {
    if (spent() >= SPEND_LIMIT_USD) throw new Error(`spend limit of $${SPEND_LIMIT_USD} reached (see ${SPEND_LOG})`)
    const { key } = settings()
    const headers = new Headers(init.headers)
    headers.set("authorization", `Bearer ${key}`)
    const response = await fetch(input, { ...init, headers, body: withUsage(init.body) })
    if (!response.ok || !response.body) return response
    if ((response.headers.get("content-type") ?? "").includes("text/event-stream")) {
      const [mine, theirs] = response.body.tee()
      void watchStream(flow, mine).catch(() => {})
      return new Response(theirs, { status: response.status, statusText: response.statusText, headers: response.headers })
    }
    const payload = await response.clone().json().catch(() => null)
    if (payload) note(flow, payload, toolNames(payload))
    return response
  }
}

export { API, openrouterFetch, settings, SPEND_LOG, SYSTEM }
