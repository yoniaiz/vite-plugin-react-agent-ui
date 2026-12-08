import { execFileSync, spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { parseArgs } from "node:util"
import { openScreen } from "../../agent/harness/browser.mjs"
import { isCorrect, prompt, system, tasks, toolPath } from "./task.mjs"

const { values: flags } = parseArgs({
  options: {
    model: { type: "string", default: "sonnet" },
    runs: { type: "string", default: "1" },
    task: { type: "string", default: Object.keys(tasks).join(",") },
    arm: { type: "string", default: "" },
    headless: { type: "boolean", default: false },
    width: { type: "string", default: "1280" },
    out: { type: "string" },
  },
})
const chosen = flags.task.split(",")
for (const name of chosen) {
  if (!tasks[name]) {
    console.error(`Tasks: ${Object.keys(tasks).join(", ")}.`)
    process.exit(1)
  }
}
const out = flags.out ?? mkdtempSync(path.join(tmpdir(), "component-names-benchmark-"))
const width = Number(flags.width)
const token = randomUUID()
const children = []
const stop = () => children.forEach((child) => child.kill())
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => (stop(), process.exit(0)))

const parentSession = /^(CLAUDECODE|CLAUDE_EFFORT|CLAUDE_PID|AI_AGENT|CLAUDE_CODE_.*)$/
const agentEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !parentSession.test(key)))

function start(command, args, options) {
  const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], ...options })
  children.push(child)
  let output = ""
  child.stdout.on("data", (chunk) => (output += chunk))
  return new Promise((resolve) => {
    child.on("error", () => resolve(null))
    child.on("close", () => resolve(output))
  })
}

async function claude(args, options) {
  const output = await start("claude", [...args, "--output-format", "json", "--model", flags.model], { env: agentEnv, ...options })
  if (output === null) return { missing: true }
  try {
    return JSON.parse(output)
  } catch {
    return { is_error: true, result: output }
  }
}

const isOurs = (port) =>
  fetch(`http://localhost:${port}`).then(
    (response) => response.text().then((html) => html.includes("/@component-names/state")),
    () => false
  )
const isTaken = (port) => fetch(`http://localhost:${port}`).then(() => true, () => false)

async function appUrl() {
  let port = 5460
  while (await isTaken(port)) port++
  start("pnpm", ["dev"], { cwd: path.join(import.meta.dirname, ".."), env: { ...process.env, BENCHMARK_PORT: String(port) } })
  for (let tries = 0; tries < 120; tries++) {
    if (await isOurs(port)) return `http://localhost:${port}`
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error("The fixture app didn't start.")
}

async function operate(task, round, app) {
  const index = chosen.indexOf(task)
  const port = 5640 + index
  const screen = await openScreen({
    app,
    port,
    token,
    screen: "invoice-editor",
    tools: "agent",
    dir: path.join(out, `${round}`, task),
    label: task,
    headed: !flags.headless,
    x: index * 400,
    width,
  })
  const started = Date.now()
  const result = await claude(
    [
      "-p",
      prompt({ port, tools: screen.tools, task }),
      "--system-prompt",
      system,
      "--tools",
      "Bash",
      "--disable-slash-commands",
      "--strict-mcp-config",
      "--allowedTools",
      `Bash(node ${toolPath}:*)`,
    ],
    {
      cwd: mkdtempSync(path.join(tmpdir(), "component-names-cwd-")),
      env: { ...agentEnv, AGENT_BENCHMARK_TOKEN: token },
    }
  )
  const usage = result.usage ?? {}
  const measured = {
    task,
    calls: screen.stats.calls,
    chars: screen.stats.chars,
    seconds: (Date.now() - started) / 1000,
    tokens:
      (usage.input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.output_tokens ?? 0),
    cost: result.total_cost_usd ?? 0,
    correct: screen.stats.done && isCorrect(task, screen.stats.saved),
    models: Object.keys(result.modelUsage ?? {}),
    message: result.result ?? "",
    answers: screen.stats.saved[0]?.answers ?? [],
  }
  await screen.close()
  return measured
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

function table(rows) {
  const columns = [
    ["Task", (row) => row.task],
    ["Tool calls", (row) => row.calls],
    ["Text read", (row) => `${(row.chars / 1000).toFixed(1)}k`],
    ["Time", (row) => `${row.seconds.toFixed(0)} s`],
    ["Tokens", (row) => `${(row.tokens / 1000).toFixed(1)}k`],
    ["Cost", (row) => `$${row.cost.toFixed(3)}`],
    ["Correct", (row) => (typeof row.correct === "string" ? row.correct : row.correct ? "yes" : "no")],
  ]
  const cells = [columns.map(([title]) => title), ...rows.map((row) => columns.map(([, show]) => String(show(row))))]
  const widths = columns.map((_, index) => Math.max(...cells.map((line) => line[index].length)))
  return cells.map((line) => line.map((cell, index) => cell.padEnd(widths[index])).join("  ")).join("\n")
}

const check = await claude(["-p", "Reply with ok."])
if (check.missing || check.is_error) {
  console.error(`Claude Code can't run: ${check.result ?? "not installed"}`)
  process.exit(1)
}
const cli = execFileSync("claude", ["--version"], { encoding: "utf8" }).trim()

const app = await appUrl()
const rounds = []
for (let round = 1; round <= Number(flags.runs); round++) {
  const rows = await Promise.all(chosen.map((task) => operate(task, round, app)))
  rounds.push(rows)
  console.log(`\nRun ${round}, component names${flags.arm ? `, arm ${flags.arm}` : ""}, ${flags.model}\n`)
  console.log(table(rows))
}

const medians = chosen.map((task, index) => {
  const runs = rounds.map((rows) => rows[index])
  const of = (key) => median(runs.map((row) => row[key]))
  return {
    task,
    calls: of("calls"),
    chars: of("chars"),
    seconds: of("seconds"),
    tokens: of("tokens"),
    cost: of("cost"),
    correct: `${runs.filter((row) => row.correct).length}/${runs.length}`,
  }
})
if (rounds.length > 1) {
  console.log(`\nMedian of ${rounds.length} runs\n`)
  console.log(table(medians))
}
const models = [...new Set(rounds.flat().flatMap((row) => row.models))]
const spent = check.total_cost_usd ?? 0
const runsCost = rounds.flat().reduce((sum, row) => sum + row.cost, 0)
writeFileSync(
  path.join(out, "results.json"),
  JSON.stringify({ task: "component-names", arm: flags.arm, model: flags.model, models, cli, checkCost: spent, rounds, medians }, null, 2)
)
console.log(`\nModels: ${models.join(", ")}. CLI: ${cli}. Spent $${(spent + runsCost).toFixed(3)}.\nResults and every tool call: ${out}`)
stop()
process.exit(0)
