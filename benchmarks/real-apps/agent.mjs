// Modified from vercel-labs/ui benchmarks/agent at f7d6fed (harness/bench.mjs, browser.mjs, task.mjs); see ../agent/NOTICE.md.
import { spawn } from "node:child_process"
import { appendFileSync, mkdtempSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import path from "node:path"
import { system, toolPath } from "../agent/harness/task.mjs"

const ANSWER_KEPT = 4000
const SESSION_ENV = /^(CLAUDECODE|CLAUDE_EFFORT|CLAUDE_PID|AI_AGENT|CLAUDE_CODE_.*)$/

function browserTools(page) {
  const snapshot = () => page.locator("body").ariaSnapshot({ mode: "ai" })
  const settled = async () => {
    await page.waitForTimeout(150)
    return snapshot()
  }
  return {
    snapshot,
    async click(ref) {
      await page.locator(`aria-ref=${ref}`).click({ timeout: 3000 })
      return settled()
    },
    async type(ref, text) {
      await page.locator(`aria-ref=${ref}`).fill(text, { timeout: 3000 })
      return settled()
    },
    async press(key) {
      await page.keyboard.press(key)
      return settled()
    },
  }
}

function agentTools(page, tools) {
  const call = (name) => (input) =>
    page.evaluate(([name, input]) => window.agentUI.call(name, input), [name, input ? JSON.parse(input) : {}])
  return Object.fromEntries(tools.map((tool) => [tool.name, call(tool.name)]))
}

const browserToolList = (port) => `Tools (browser tools):
- snapshot: the page's accessibility tree, with a ref like [ref=e10] on each element.
- click <ref>: clicks that element. Returns the new snapshot.
- type <ref> <text>: fills a text field with the text, replacing what's there. Quote text with spaces. Returns the new snapshot.
- press <key>: presses a key on whatever has focus, like Enter, Escape, ArrowDown, Home, End or Tab. Returns the new snapshot.
- done: finish.

Example: node ${toolPath} ${port} click e10`

const agentToolList = (port, tools) => `Tools (the page's own tools). Each takes its input as one JSON argument:
${tools.map((tool) => `- ${tool.name}: ${tool.description} Input: ${JSON.stringify(tool.inputSchema)}`).join("\n")}
- done: finish.

Example: node ${toolPath} ${port} query '{"text":"Jane"}'`

function prompt({ port, task, tools }) {
  return `You are an agent operating a web app that is already open in a browser. Your job is a normal user task in that app.

Task: ${task}

Rules:
- Your only way to see or act on the app is this command, run with Bash: node ${toolPath} ${port} <tool> [args...]
- Do not read, search, list or change any files, do not run any other command, and do not look at source code. Only that one command, one tool per Bash call.
- Check that everything really has the right value before you save.
- When the task is done, or you give up, run the tool \`done\` exactly once.
- Your final message: succeeded or not, the number of tool calls you made, and anything that went wrong or was hard. Keep it under 120 words.

${tools ? agentToolList(port, tools) : browserToolList(port)}`
}

async function serveTools({ page, tools, port, token, dir }) {
  const described = tools === "agent" ? await page.evaluate(() => window.agentUI?.tools ?? null) : null
  if (tools === "agent" && !described) {
    throw new Error("The page has no window.agentUI: add the plugin line to the app first (task 10b).")
  }
  const available = described ? agentTools(page, described) : browserTools(page)
  const started = Date.now()
  const stats = { calls: 0, chars: 0, done: false }

  async function answer(request) {
    let body = ""
    for await (const chunk of request) body += chunk
    const { tool, args = [] } = JSON.parse(body || "{}")
    const at = Date.now()
    stats.calls++
    if (tool === "done") {
      stats.done = true
      return "Done."
    }
    let result
    try {
      if (!Object.hasOwn(available, tool)) {
        throw new Error(`Unknown tool ${tool}. Tools: ${[...Object.keys(available), "done"].join(", ")}`)
      }
      result = await available[tool](...args)
    } catch (error) {
      result = { error: String(error?.message ?? error).split("\n")[0] }
    }
    const text = typeof result === "string" ? result : JSON.stringify(result)
    stats.chars += text.length
    appendFileSync(
      path.join(dir, "calls.jsonl"),
      `${JSON.stringify({ at: at - started, ms: Date.now() - at, tool, args, chars: text.length, answer: text.slice(0, ANSWER_KEPT) })}\n`
    )
    return text
  }

  const server = createServer(async (request, response) => {
    if (request.headers.authorization !== `Bearer ${token}`) {
      response.writeHead(401).end("Unauthorized.")
      return
    }
    try {
      response.end(await answer(request))
    } catch {
      response.writeHead(400).end("Bad request.")
    }
  })
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve))
  return { stats, described, close: () => new Promise((resolve) => server.close(resolve)) }
}

function cleanEnv(extra) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !SESSION_ENV.test(key)))
  return { ...env, ...extra }
}

function claude(args, { model, env, cwd, timeoutMs }) {
  return new Promise((resolve) => {
    const child = spawn("claude", [...args, "--output-format", "json", "--model", model], {
      stdio: ["ignore", "pipe", "pipe"],
      env: cleanEnv(env),
      cwd,
    })
    let output = ""
    const timer = setTimeout(() => child.kill("SIGTERM"), timeoutMs)
    child.stdout.on("data", (chunk) => (output += chunk))
    child.on("error", () => {
      clearTimeout(timer)
      resolve({ missing: true })
    })
    child.on("close", () => {
      clearTimeout(timer)
      try {
        resolve(JSON.parse(output))
      } catch {
        resolve({ is_error: true, result: output })
      }
    })
  })
}

async function runAgent({ page, tools, task, port, token, dir, model, budget, timeoutMs }) {
  const served = await serveTools({ page, tools, port, token, dir })
  const started = Date.now()
  const args = [
    "-p",
    prompt({ port, task, tools: served.described }),
    "--system-prompt",
    system,
    "--tools",
    "Bash",
    "--disable-slash-commands",
    "--strict-mcp-config",
    "--allowedTools",
    `Bash(node ${toolPath}:*)`,
  ]
  if (budget !== undefined) args.push("--max-budget-usd", budget.toFixed(2))
  const result = await claude(args, {
    model,
    env: { AGENT_BENCHMARK_TOKEN: token },
    cwd: mkdtempSync(path.join(tmpdir(), "real-apps-cwd-")),
    timeoutMs,
  })
  await served.close()
  const usage = result.usage ?? {}
  return {
    calls: served.stats.calls,
    chars: served.stats.chars,
    done: served.stats.done,
    seconds: (Date.now() - started) / 1000,
    tokens:
      (usage.input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.output_tokens ?? 0),
    cost: result.total_cost_usd ?? 0,
    models: Object.keys(result.modelUsage ?? {}),
    message: result.result ?? "",
    error: result.is_error ? String(result.subtype ?? result.result ?? "error").slice(0, 500) : null,
    cli: result,
  }
}

export { claude, runAgent }
