import { spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { chromium } from "@playwright/test"
import { createServer } from "vite"

const PORT = Number(process.env.PORT ?? 6340)
const TASK = "In the app open in my browser, turn off email alerts, switch my plan to Pro and save the settings."
const here = path.dirname(new URL(import.meta.url).pathname)
const out = process.argv[2] ?? path.join(here, "..", "test-output", "claude-code-mcp")
const url = `http://localhost:${PORT}/__agent-ui/mcp`

function env() {
  const copy = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined || key === "CLAUDECODE" || key === "CLAUDE_EFFORT" || key.startsWith("CLAUDE_CODE_")) continue
    copy[key] = value
  }
  return copy
}

function claude(cwd, args) {
  return new Promise((resolve) => {
    const child = spawn("claude", args, { cwd, env: env(), stdio: ["ignore", "pipe", "pipe"] })
    const timer = setTimeout(() => child.kill(), 240_000)
    let out = ""
    let err = ""
    child.stdout.on("data", (chunk) => (out += chunk))
    child.stderr.on("data", (chunk) => (err += chunk))
    child.on("close", (status) => {
      clearTimeout(timer)
      resolve({ status, out, err })
    })
  })
}

mkdirSync(out, { recursive: true })
const server = await createServer({ configFile: path.join(here, "..", "vite.config.ts"), root: path.join(here, ".."), server: { port: PORT, strictPort: true } })
await server.listen()
const browser = await chromium.launch()
const page = await browser.newPage()
try {
  await page.goto(`http://localhost:${PORT}/plain/`)
  await page.waitForFunction(() => Array.isArray(window.agentUI?.tools))
  await page.waitForTimeout(500)

  const project = mkdtempSync(path.join(tmpdir(), "agent-ui-claude-mcp-"))
  const add = await claude(project, ["mcp", "add", "--scope", "project", "--transport", "http", "agent-ui", url])
  const config = readFileSync(path.join(project, ".mcp.json"), "utf8")
  const list = await claude(project, ["mcp", "get", "agent-ui"])
  const run = await claude(project, [
    "-p",
    TASK,
    "--mcp-config",
    path.join(project, ".mcp.json"),
    "--strict-mcp-config",
    "--allowedTools",
    "mcp__agent-ui__run",
    "mcp__agent-ui__see_screen",
    "mcp__agent-ui__find",
    "--model",
    process.env.CLAUDE_MODEL ?? "sonnet",
    "--max-budget-usd",
    "0.5",
    "--no-session-persistence",
    "--output-format",
    "stream-json",
    "--verbose",
  ])
  const events = run.out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line)
      } catch {
        return null
      }
    })
    .filter(Boolean)
  const calls = events.flatMap((event) =>
    event.type === "assistant" ? (event.message?.content ?? []).filter((part) => part.type === "tool_use").map((part) => ({ name: part.name, input: part.input })) : []
  )
  const final = events.find((event) => event.type === "result") ?? {}
  const saved = JSON.parse((await page.getByTestId("saved").textContent()) ?? "{}")
  const summary = {
    add: { status: add.status, out: add.out.trim() },
    config: JSON.parse(config),
    get: list.out.trim(),
    calls,
    answer: final.result,
    cost: final.total_cost_usd,
    model: Object.keys(final.modelUsage ?? {}),
    saved,
    correct: saved.alerts === false && saved.plan === "Pro" && saved.deleted === false,
  }
  writeFileSync(path.join(out, "result.json"), `${JSON.stringify(summary, null, 2)}\n`)
  console.log(JSON.stringify(summary, null, 2))
} finally {
  await browser.close()
  await server.close()
}
