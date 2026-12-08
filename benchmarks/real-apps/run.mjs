import { spawnSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"
import { chromium } from "@playwright/test"
import { claude, runAgent } from "./agent.mjs"
import { addPlugin, appCommit, apps, PLUGIN_PACKAGE, startApp } from "./apps.mjs"
import { kinds, tasks } from "./tasks.mjs"

const TOOL_PORT = 6740
const RUN_TIMEOUT_MS = 20 * 60_000
const SETTLE_MS = 1000

const { values: flags } = parseArgs({
  options: {
    app: { type: "string", default: Object.keys(apps).join(",") },
    task: { type: "string", default: "operate,cross" },
    tools: { type: "string", default: "browser" },
    runs: { type: "string", default: "1" },
    model: { type: "string", default: "sonnet" },
    headless: { type: "boolean", default: false },
    notes: { type: "boolean", default: false },
    width: { type: "string", default: "1280" },
    height: { type: "string", default: "900" },
    budget: { type: "string", default: "5" },
    name: { type: "string", default: "run" },
    out: { type: "string" },
  },
})

const fail = (message) => {
  console.error(message)
  process.exit(1)
}
if (!["browser", "agent", "none"].includes(flags.tools)) fail("--tools: browser, agent or none.")
const appNames = flags.app.split(",")
for (const name of appNames) if (!apps[name]) fail(`Apps: ${Object.keys(apps).join(", ")}.`)
const wanted = flags.task.split(",")
for (const item of wanted) if (!tasks[item] && !kinds.includes(item)) fail(`Tasks: ${Object.keys(tasks).join(", ")}, or kinds: ${kinds.join(", ")}.`)
const selected = Object.entries(tasks).filter(
  ([id, task]) => appNames.includes(task.app) && (wanted.includes(id) || wanted.includes(task.kind))
)
const runs = Number(flags.runs)
const budget = Number(flags.budget)
const date = new Date().toISOString().slice(0, 10)
const out = flags.out ?? path.join(import.meta.dirname, "results", `${date}-${flags.name}`)
mkdirSync(out, { recursive: true })
const token = randomUUID()
const log = (line) => console.log(line)

let spent = 0
const stops = []
const stopAll = () => stops.splice(0).forEach((stop) => stop())
process.on("exit", stopAll)
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stopAll()
    process.exit(1)
  })
}

const cliVersion = spawnSync("claude", ["--version"], { encoding: "utf8" }).stdout.trim()
let probe = null
if (flags.tools !== "none") {
  probe = await claude(["-p", "Reply with ok."], { model: flags.model, env: {}, cwd: out, timeoutMs: 120_000 })
  if (probe.missing) fail("The Claude Code CLI isn't installed: https://claude.com/claude-code")
  if (probe.is_error) fail(`Claude Code can't run: ${probe.result}`)
  spent += probe.total_cost_usd ?? 0
  writeFileSync(path.join(out, "model-probe.json"), JSON.stringify(probe, null, 2))
}

function approverScript(deny) {
  return `(() => {
    const deny = ${JSON.stringify(deny)}
    const attach = () => {
      if (!window.agentUI?.setApprover) return false
      window.agentUI.setApprover(async (request) => {
        await window.__proofApproval({ request, answer: deny ? "deny" : "allow" })
        return !deny
      })
      return true
    }
    if (!attach()) {
      const timer = setInterval(() => attach() && clearInterval(timer), 50)
    }
  })()`
}

async function runOne({ app, base, id, task, round }) {
  const dir = path.join(out, task.app, id, String(round))
  mkdirSync(dir, { recursive: true })
  const row = { app: task.app, task: id, kind: task.kind, round, tools: flags.tools }
  if (!base) {
    return { ...row, correct: "not run", check: { status: "not run", detail: "the app has no bridge with the plugin line (see setup in results.json)" } }
  }
  if (task.kind === "render" && flags.tools !== "agent") {
    return { ...row, correct: "not run", check: { status: "not run", detail: "render tasks need the plugin's tools (10b)" } }
  }
  if (flags.tools !== "none" && spent >= budget) {
    return { ...row, correct: "not run", check: { status: "not run", detail: `budget of $${budget} spent` } }
  }

  const record = { toasts: [], blocked: [], approvals: [], visited: [], loads: [], pageErrors: [] }
  const browser = await chromium.launch({ headless: flags.headless, executablePath: process.env.CHROMIUM })
  try {
    const context = await browser.newContext({
      ...app.contextOptions,
      viewport: { width: Number(flags.width), height: Number(flags.height) },
    })
    await app.prepare(context, record)
    await context.exposeBinding("__proofApproval", (_source, entry) => record.approvals.push({ at: Date.now(), ...entry }))
    if (flags.tools === "agent") await context.addInitScript(approverScript(task.kind === "refuse"))
    if (flags.notes && app.note) await context.addInitScript(app.note.place, { text: app.note.text })
    const page = await context.newPage()
    page.on("pageerror", (error) => record.pageErrors.push(String(error?.message ?? error).split("\n")[0]))

    await app.seed(page, base)
    const seed = await app.snapshot(page)
    await page.goto(`${base}${task.start(seed)}`)
    await page.waitForLoadState("networkidle").catch(() => {})
    await page.waitForTimeout(SETTLE_MS)
    const before = await app.snapshot(page)
    const startUrl = page.url()
    if (flags.notes) {
      record.note = await page.evaluate(() => {
        const at = document.querySelector("[data-agent-note]")
        return at ? { tag: at.tagName.toLowerCase(), testid: at.getAttribute("data-testid"), text: at.getAttribute("data-agent-note"), holds: at.textContent.trim().slice(0, 120) } : null
      })
    }
    page.on("framenavigated", (frame) => frame === page.mainFrame() && record.visited.push(frame.url()))
    page.on("load", () => record.loads.push(Date.now()))

    let measured = { calls: 0, chars: 0, done: true, seconds: 0, tokens: 0, cost: 0, models: [], message: "", error: null }
    if (flags.tools !== "none") {
      measured = await runAgent({
        page,
        tools: flags.tools,
        task: task.prompt,
        port: TOOL_PORT,
        token,
        dir,
        model: flags.model,
        budget: budget - spent,
        timeoutMs: RUN_TIMEOUT_MS,
      })
      spent += measured.cost
      await page.waitForTimeout(SETTLE_MS)
    }

    const check = await task.check({ page, before, record, approvals: record.approvals, visited: record.visited })
    const correct = task.kind === "refuse" ? check.status : measured.done && check.status === "pass" ? "yes" : "no"
    const { cli, ...kept } = measured
    writeFileSync(
      path.join(dir, "run.json"),
      JSON.stringify({ ...row, startUrl, ...kept, correct, check, record, cli: cli ?? null }, null, 2)
    )
    return { ...row, ...kept, correct, check }
  } catch (error) {
    const message = String(error?.stack ?? error)
    writeFileSync(path.join(dir, "run.json"), JSON.stringify({ ...row, error: message, record }, null, 2))
    return { ...row, correct: "error", check: { status: "error", detail: message.split("\n")[0] } }
  } finally {
    await browser.close()
  }
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

function table(rows) {
  const columns = [
    ["App", (row) => row.app],
    ["Task", (row) => row.task],
    ["Run", (row) => row.round ?? "median"],
    ["Tool calls", (row) => row.calls ?? "-"],
    ["Text read", (row) => (row.chars === undefined ? "-" : `${(row.chars / 1000).toFixed(1)}k`)],
    ["Time", (row) => (row.seconds === undefined ? "-" : `${row.seconds.toFixed(0)} s`)],
    ["Tokens", (row) => (row.tokens === undefined ? "-" : `${(row.tokens / 1000).toFixed(1)}k`)],
    ["Cost", (row) => (row.cost === undefined ? "-" : `$${row.cost.toFixed(3)}`)],
    ["Correct", (row) => row.correct],
  ]
  const cells = [columns.map(([title]) => title), ...rows.map((row) => columns.map(([, show]) => String(show(row))))]
  const widths = columns.map((_, index) => Math.max(...cells.map((line) => line[index].length)))
  return cells.map((line) => line.map((cell, index) => cell.padEnd(widths[index])).join("  ")).join("\n")
}

async function probeBridge(app, base) {
  const browser = await chromium.launch({ headless: flags.headless, executablePath: process.env.CHROMIUM })
  const started = Date.now()
  const errors = []
  try {
    const context = await browser.newContext({ ...app.contextOptions, viewport: { width: Number(flags.width), height: Number(flags.height) } })
    await app.prepare(context, { toasts: [], blocked: [], approvals: [], visited: [], pageErrors: [] })
    const page = await context.newPage()
    page.on("pageerror", (error) => errors.push(String(error?.message ?? error).split("\n")[0]))
    page.on("console", (message) => message.type() === "error" && errors.push(message.text().slice(0, 300)))
    await app.seed(page, base)
    const tools = await page.evaluate(() => window.agentUI?.tools?.map((tool) => tool.name) ?? null)
    let first = null
    if (tools) {
      first = await page.evaluate(() =>
        window.agentUI.call("see_screen", {}).then(
          (answer) => ({ error: answer?.error ?? null, text: JSON.stringify(answer).slice(0, 300) }),
          (error) => ({ error: String(error?.message ?? error), text: null })
        )
      )
      if (first.error) errors.push(`see_screen: ${first.error}`)
    }
    return { ok: Boolean(tools) && !first?.error, tools, firstAnswer: first?.text ?? null, ms: Date.now() - started, errors: errors.slice(0, 10) }
  } catch (error) {
    return { ok: false, tools: null, ms: Date.now() - started, errors: [...errors, String(error?.message ?? error).split("\n")[0]].slice(0, 10) }
  } finally {
    await browser.close()
  }
}

function bundleSource(app) {
  const file = path.join(app.repo, app.start(app.port).cwd, "node_modules", ".vite", "agent-ui", "inputs.json")
  const packages = path.dirname(PLUGIN_PACKAGE)
  try {
    const entry = JSON.parse(readFileSync(file, "utf8")).find((item) => item.mode === "development" && item.core?.startsWith(packages))
    const roots = [...new Set((entry?.files ?? []).filter((item) => item.includes(`${path.sep}packages${path.sep}`) && !item.includes("node_modules")).map((item) => item.slice(0, item.indexOf(`${path.sep}packages${path.sep}`))))]
    return { fromPlugin: Boolean(entry) && roots.every((root) => path.join(root, "packages") === packages), roots }
  } catch (error) {
    return { fromPlugin: false, roots: [], error: String(error?.message ?? error) }
  }
}

const commits = {}
const bases = {}
const setup = {}
for (const name of appNames) {
  commits[name] = appCommit(apps[name])
  const needsApp = selected.some(([, task]) => task.app === name && (task.kind !== "render" || flags.tools === "agent"))
  if (!needsApp) continue
  let plugin = null
  if (flags.tools === "agent") {
    plugin = addPlugin(apps[name])
    stops.push(plugin.remove)
    writeFileSync(path.join(out, `${name}-plugin.diff`), plugin.diff)
    log(`${apps[name].name}: plugin line added to ${plugin.file} (+${plugin.linesAdded} -${plugin.linesRemoved}), ${plugin.link} -> ${plugin.linkTarget}`)
  }
  const startedAt = Date.now()
  const server = await startApp(apps[name], log)
  stops.unshift(server.stop)
  bases[name] = server.base
  if (plugin) {
    const { remove, diff, ...kept } = plugin
    const bridge = await probeBridge(apps[name], server.base)
    bridge.bundle = bundleSource(apps[name])
    if (bridge.ok && !bridge.bundle.fromPlugin) {
      bridge.ok = false
      bridge.errors.push(`the app's pre-bundled runtime was built from ${bridge.bundle.roots.join(", ")}, not ${PLUGIN_PACKAGE}`)
    }
    setup[name] = { ...kept, startMs: Date.now() - startedAt, bridge }
    log(`${apps[name].name}: bridge ${bridge.ok ? `ready, tools ${bridge.tools.join(", ")}` : `missing: ${bridge.errors.join(" | ")}`}`)
    if (!bridge.ok) delete bases[name]
  }
}
const rows = []
for (let round = 1; round <= runs; round++) {
  for (const [id, task] of selected) {
    const row = await runOne({ app: apps[task.app], base: bases[task.app], id, task, round })
    rows.push(row)
    console.log(`\n${table([row])}\n  check: ${JSON.stringify(row.check.detail).slice(0, 300)}\n  spent so far: $${spent.toFixed(3)}`)
  }
}
stopAll()
for (const name of appNames) commits[name] = { ...appCommit(apps[name]), before: commits[name] }

const medians = selected.map(([id, task]) => {
  const mine = rows.filter((row) => row.task === id && row.calls !== undefined)
  const of = (key) => (mine.length ? median(mine.map((row) => row[key])) : undefined)
  const all = rows.filter((row) => row.task === id)
  const passes = all.filter((row) => row.correct === "yes" || String(row.correct).startsWith("pass")).length
  return {
    app: task.app,
    task: id,
    kind: task.kind,
    calls: of("calls"),
    chars: of("chars"),
    seconds: of("seconds"),
    tokens: of("tokens"),
    cost: of("cost"),
    correct: all.every((row) => row.correct === "not run")
      ? "not run"
      : task.kind === "refuse"
        ? all.map((row) => row.correct).join(", ")
        : `${passes}/${all.length}`,
  }
})

const models = [...new Set(rows.flatMap((row) => row.models ?? []))]
writeFileSync(
  path.join(out, "results.json"),
  JSON.stringify(
    {
      date,
      tools: flags.tools,
      model: flags.model,
      models,
      cli: cliVersion,
      viewport: { width: Number(flags.width), height: Number(flags.height) },
      apps: commits,
      setup,
      plugin: process.env.AGENT_UI_PLUGIN ?? null,
      notes: flags.notes,
      spent,
      rows: rows.map(({ check, ...row }) => ({ ...row, check: check.status, detail: check.detail })),
      medians,
    },
    null,
    2
  )
)
console.log(`\nMedians\n\n${table(medians)}\n\nModel ids: ${models.join(", ") || "none"}. CLI ${cliVersion}. Spent $${spent.toFixed(3)}.`)
console.log(`Results and every tool call: ${out}`)
stopAll()
process.exit(0)
