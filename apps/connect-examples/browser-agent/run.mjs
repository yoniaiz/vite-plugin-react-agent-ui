import { spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import path from "node:path"
import { parseArgs } from "node:util"
import { chromium } from "@playwright/test"

const { values: flags } = parseArgs({
  options: {
    arm: { type: "string", default: "with" },
    runs: { type: "string", default: "1" },
    model: { type: "string", default: "sonnet" },
    budget: { type: "string", default: "0.6" },
    out: { type: "string" },
  },
})

const DEMO = path.join(import.meta.dirname, "..", "..", "demo")
const SKILL = readFileSync(path.join(import.meta.dirname, "..", "..", "..", "skills", "agent-ui", "SKILL.md"), "utf8").replace(/^---[\s\S]*?---\n/, "")
const TOOL = path.join(import.meta.dirname, "tool.mjs")
const APP_PORT = 6330
const TOOL_PORT = 6331
const POINTER = /<meta name="agent-ui"[^>]*>|<link rel="describedby"[^>]*>/g
const SWITCHES = 'await go("/settings/notifications"); return (await find("", { kind: "switch" })).map((item) => item.place + " > " + item.name + " = " + item.value)'
const EXPECTED = { "Email > Weekly digest": false, "Email > Invoice paid": false, "Slack > Weekly digest": true, "Email > Deploy failures": true, "Slack > Deploy failures": true, "Slack > Invoice paid": false, "Email > New customer": false, "Slack > New customer": true }
const TASK = `Task: in the notification settings, turn off the weekly digest and the invoice paid emails, and turn on the weekly digest in Slack. Leave the other notifications as they are.`
const SYSTEM = "You operate a web app for the user through one command, run with the Bash tool. Do what the user's message asks and follow its rules exactly."
const out = flags.out ?? mkdtempSync(path.join(tmpdir(), "connect-browser-agent-"))
const token = randomUUID()

function prompt(withSkill) {
  return `You are an agent operating a web app that is already open in a browser. Your job is a normal user task in that app.

${TASK}

Tools (browser tools), each run as: node ${TOOL} ${TOOL_PORT} <tool> [args...]
- snapshot: the page's accessibility tree, with a ref like [ref=e10] on each element.
- click <ref>: clicks that element. Returns the new snapshot.
- type <ref> <text>: fills a text field with the text, replacing what's there. Quote text with spaces. Returns the new snapshot.
- press <key>: presses a key on whatever has focus, like Enter, Escape or Tab. Returns the new snapshot.
- evaluate <function>: runs a JavaScript function in the page, like '() => document.title' or 'async () => ...', and returns its result as JSON.
- done: finish.

Example: node ${TOOL} ${TOOL_PORT} click e10${withSkill ? `\n\nA skill you have for browser work:\n\n${SKILL}` : ""}`
}

function start(command, args, options) {
  const child = spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] })
  let output = ""
  child.stdout.on("data", (chunk) => (output += chunk))
  child.stderr.on("data", (chunk) => (output += chunk))
  return { child, closed: new Promise((resolve) => child.on("close", () => resolve(output))) }
}

function childEnv() {
  const env = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (key === "CLAUDECODE" || key === "CLAUDE_EFFORT" || key.startsWith("CLAUDE_CODE_")) continue
    env[key] = value
  }
  return { ...env, CONNECT_AGENT_TOKEN: token }
}

async function waitFor(url) {
  for (let tries = 0; tries < 120; tries++) {
    if (await fetch(url).then((response) => response.ok, () => false)) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`${url} didn't start`)
}

async function once(arm, round) {
  const withSkill = arm === "with"
  const strip = arm === "without"
  const dir = path.join(out, `${round}-${arm}`)
  mkdirSync(dir, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  if (strip) {
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() !== "document") return route.continue()
      const response = await route.fetch()
      await route.fulfill({ response, body: (await response.text()).replace(POINTER, "") })
    })
  }
  await page.goto(`http://localhost:${APP_PORT}/`)
  await page.waitForFunction(() => typeof window.agentUI?.call === "function")
  const pointer = await page.locator('meta[name="agent-ui"]').count()
  const stats = { calls: 0, chars: 0, byTool: {}, usedAgentUI: false, ranRun: false, done: false }
  const snapshot = () => page.locator("body").ariaSnapshot({ mode: "ai" })
  const settled = async () => (await page.waitForTimeout(150), snapshot())
  const tools = {
    snapshot,
    click: async (ref) => (await page.locator(`aria-ref=${ref}`).click({ timeout: 3000 }), settled()),
    type: async (ref, text) => (await page.locator(`aria-ref=${ref}`).fill(text, { timeout: 3000 }), settled()),
    press: async (key) => (await page.keyboard.press(key), settled()),
    evaluate: async (source) => {
      if (source.includes("agentUI")) stats.usedAgentUI = true
      if (/call\(\s*["']run["']|agentUI\.run\(/.test(source)) stats.ranRun = true
      return JSON.stringify(await page.evaluate((code) => (0, eval)(`(${code})`)(), source))
    },
  }
  const server = createServer(async (request, response) => {
    if (request.headers.authorization !== `Bearer ${token}`) return response.writeHead(401).end()
    let body = ""
    for await (const chunk of request) body += chunk
    const { tool, args = [] } = JSON.parse(body || "{}")
    stats.calls++
    stats.byTool[tool] = (stats.byTool[tool] ?? 0) + 1
    let text
    if (tool === "done") {
      stats.done = true
      text = "Done."
    } else {
      try {
        if (!tools[tool]) throw new Error(`Unknown tool ${tool}. Tools: ${Object.keys(tools).join(", ")}, done`)
        text = String(await tools[tool](...args))
      } catch (error) {
        text = JSON.stringify({ error: String(error?.message ?? error).split("\n")[0] })
      }
    }
    stats.chars += text.length
    appendFileSync(path.join(dir, "calls.jsonl"), `${JSON.stringify({ tool, args: args.map((arg) => String(arg).slice(0, 2000)), chars: text.length })}\n`)
    response.end(text)
  })
  await new Promise((resolve) => server.listen(TOOL_PORT, "127.0.0.1", resolve))
  const started = Date.now()
  const result = await start(
    "claude",
    ["-p", prompt(withSkill), "--system-prompt", SYSTEM, "--tools", "Bash", "--disable-slash-commands", "--strict-mcp-config", "--no-session-persistence", "--allowedTools", `Bash(node ${TOOL}:*)`, "--max-budget-usd", flags.budget, "--output-format", "json", "--model", flags.model],
    { cwd: mkdtempSync(path.join(tmpdir(), "connect-agent-cwd-")), env: childEnv() }
  ).closed
  const seconds = (Date.now() - started) / 1000
  let parsed = {}
  try {
    parsed = JSON.parse(result)
  } catch {
    parsed = { result }
  }
  const answer = await page.evaluate((script) => window.agentUI.call("run", { script }), SWITCHES)
  const lines = answer.value ?? []
  const state = Object.fromEntries(
    Object.keys(EXPECTED).map((name) => {
      const line = lines.find((entry) => entry.startsWith(`${name} `))
      return [name, line ? line.endsWith("= true") : null]
    })
  )
  const correct = Object.entries(EXPECTED).every(([name, value]) => state[name] === value)
  const usage = parsed.usage ?? {}
  const row = {
    arm,
    pointerInPage: pointer > 0,
    calls: stats.calls,
    byTool: stats.byTool,
    usedAgentUI: stats.usedAgentUI,
    ranRun: stats.ranRun,
    chars: stats.chars,
    seconds,
    tokens: (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.output_tokens ?? 0),
    cost: parsed.total_cost_usd ?? 0,
    correct,
    state,
    message: String(parsed.result ?? "").slice(0, 400),
  }
  writeFileSync(path.join(dir, "result.json"), JSON.stringify(row, null, 2))
  server.close()
  await browser.close()
  return row
}

const app = start("pnpm", ["exec", "vite", "--port", String(APP_PORT), "--strictPort"], { cwd: DEMO })
try {
  await waitFor(`http://localhost:${APP_PORT}/`)
  const rows = []
  for (let round = 1; round <= Number(flags.runs); round++) {
    for (const arm of flags.arm === "all" ? ["without", "pointer", "with"] : [flags.arm]) {
      const row = await once(arm, round)
      rows.push(row)
      console.log(JSON.stringify(row))
    }
  }
  writeFileSync(path.join(out, "rows.json"), JSON.stringify(rows, null, 2))
  console.log(`out: ${out}`)
} finally {
  app.child.kill()
}
