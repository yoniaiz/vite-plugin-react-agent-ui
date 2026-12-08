import { execFileSync, spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { parseArgs } from "node:util"
import { openScreen } from "../../agent/harness/browser.mjs"
import { isCorrect, prompt, system, toolPath } from "./task.mjs"

const arms = [
  { tools: "browser", library: "Demo, browser tools" },
  { tools: "agent", library: "Demo + plugin (run, see_app)" },
]

const { values: flags } = parseArgs({
  options: {
    model: { type: "string", default: "sonnet" },
    runs: { type: "string", default: "1" },
    only: { type: "string" },
    headless: { type: "boolean", default: false },
    width: { type: "string", default: "1280" },
    out: { type: "string" },
  },
})
const chosen = flags.only ? arms.filter((arm) => arm.tools === flags.only) : arms
const out = flags.out ?? mkdtempSync(path.join(tmpdir(), "cross-screen-benchmark-"))
const width = Number(flags.width)
const token = randomUUID()
const children = []
const stop = () => children.forEach((child) => child.kill())
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => (stop(), process.exit(0)))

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
  const output = await start("claude", [...args, "--output-format", "json", "--model", flags.model], options)
  if (output === null) return { missing: true }
  try {
    return JSON.parse(output)
  } catch {
    return { is_error: true, result: output }
  }
}

const isOurs = (port) =>
  fetch(`http://localhost:${port}`).then(
    (response) => response.text().then((html) => html.includes("/@cross-screen/state")),
    () => false
  )
const isTaken = (port) => fetch(`http://localhost:${port}`).then(() => true, () => false)

async function appUrl() {
  let port = 5450
  while (await isTaken(port)) port++
  start("pnpm", ["dev"], { cwd: path.join(import.meta.dirname, ".."), env: { ...process.env, BENCHMARK_PORT: String(port) } })
  for (let tries = 0; tries < 120; tries++) {
    if (await isOurs(port)) return `http://localhost:${port}`
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error("The demo app didn't start.")
}

async function operate(arm, round, app) {
  const port = 5620 + arms.indexOf(arm)
  const screen = await openScreen({
    app,
    port,
    token,
    screen: "dashboard",
    tools: arm.tools,
    dir: path.join(out, `${round}`, arm.tools),
    label: arm.library,
    headed: !flags.headless,
    x: arms.indexOf(arm) * 600,
    width,
  })
  const started = Date.now()
  const result = await claude(
    [
      "-p",
      prompt({ port, tools: screen.tools }),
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
      cwd: mkdtempSync(path.join(tmpdir(), "cross-screen-cwd-")),
      env: { ...process.env, AGENT_BENCHMARK_TOKEN: token },
    }
  )
  const usage = result.usage ?? {}
  const measured = {
    library: arm.library,
    tools: arm.tools,
    calls: screen.stats.calls,
    chars: screen.stats.chars,
    seconds: (Date.now() - started) / 1000,
    tokens:
      (usage.input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0) +
      (usage.cache_creation_input_tokens ?? 0) +
      (usage.output_tokens ?? 0),
    cost: result.total_cost_usd ?? 0,
    correct: screen.stats.done && isCorrect(screen.stats.saved),
    models: Object.keys(result.modelUsage ?? {}),
    message: result.result ?? "",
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
    ["Library", (row) => row.library],
    ["Tools", (row) => row.tools],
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
  const rows = await Promise.all(chosen.map((arm) => operate(arm, round, app)))
  rounds.push(rows)
  console.log(`\nRun ${round}, cross-screen, ${flags.model}\n`)
  console.log(table(rows))
}

const medians = chosen.map((arm, index) => {
  const runs = rounds.map((rows) => rows[index])
  const of = (key) => median(runs.map((row) => row[key]))
  return {
    library: arm.library,
    tools: arm.tools,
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
writeFileSync(path.join(out, "results.json"), JSON.stringify({ task: "cross-screen", model: flags.model, models, cli, checkCost: check.total_cost_usd ?? 0, rounds, medians }, null, 2))
console.log(`\nModels: ${models.join(", ")}. CLI: ${cli}.\nResults and every tool call: ${out}`)
stop()
process.exit(0)
