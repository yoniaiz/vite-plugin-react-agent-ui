import { spawn } from "node:child_process"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

const SESSION_ENV = /^(CLAUDECODE|CLAUDE_EFFORT|CLAUDE_PID|AI_AGENT|CLAUDE_CODE_.*)$/
const RUN_TIMEOUT_MS = 15 * 60_000
const REAL_APPS_BUDGET = "0.3"
const LIMITS = {
  "Base UI + bridge (run)": 3,
  "Ark UI + bridge (run)": 3,
  "Demo + plugin (run, see_app)": 4,
  "Actual A1": 8,
}

const here = import.meta.dirname
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)
const out = path.join(here, "results", `check-${stamp}`)
mkdirSync(out, { recursive: true })
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !SESSION_ENV.test(key)))

function run(label, script, args) {
  console.log(`\n== ${label}: node ${path.relative(here, script)} ${args.join(" ")}`)
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...args], { cwd: path.dirname(script), env, stdio: ["ignore", "inherit", "inherit"] })
    const timer = setTimeout(() => child.kill("SIGTERM"), RUN_TIMEOUT_MS)
    child.on("error", (error) => (clearTimeout(timer), resolve(String(error))))
    child.on("close", (code) => (clearTimeout(timer), resolve(code === 0 ? null : `exited with ${code}`)))
  })
}

function results(dir) {
  try {
    return JSON.parse(readFileSync(path.join(dir, "results.json"), "utf8"))
  } catch (error) {
    return { error: String(error?.message ?? error) }
  }
}

const rows = []
const missing = (label, why) => rows.push({ label, calls: null, limit: LIMITS[label], correct: false, cost: 0, problem: why })

const agentDir = path.join(out, "agent")
const agentError = await run("UI SDK benchmark", path.join(here, "agent/harness/bench.mjs"), ["--framework", "react-bridge-run", "--runs", "1", "--headless", "--out", agentDir])
const agent = results(agentDir)
let checkCosts = agent.checkCost ?? 0
for (const label of ["Base UI + bridge (run)", "Ark UI + bridge (run)"]) {
  const row = agent.rounds?.[0]?.find((item) => item.library === label)
  if (row) rows.push({ label, calls: row.calls, limit: LIMITS[label], correct: row.correct === true, cost: row.cost })
  else missing(label, agentError ?? agent.error ?? "no row in results.json")
}

const crossDir = path.join(out, "cross-screen")
const crossError = await run("Cross-screen", path.join(here, "cross-screen/harness/bench.mjs"), ["--only", "agent", "--runs", "1", "--headless", "--out", crossDir])
const cross = results(crossDir)
checkCosts += cross.checkCost ?? 0
const crossRow = cross.rounds?.[0]?.[0]
const crossLabel = "Demo + plugin (run, see_app)"
if (crossRow) rows.push({ label: crossLabel, calls: crossRow.calls, limit: LIMITS[crossLabel], correct: crossRow.correct === true, cost: crossRow.cost })
else missing(crossLabel, crossError ?? cross.error ?? "no row in results.json")

const realDir = path.join(out, "real-apps")
const realError = await run("Real apps, A1 on Actual", path.join(here, "real-apps/run.mjs"), ["--app", "actual", "--task", "A1", "--tools", "agent", "--runs", "1", "--headless", "--budget", REAL_APPS_BUDGET, "--out", realDir])
const real = results(realDir)
const realRow = real.rows?.find((item) => item.task === "A1")
if (realRow && realRow.calls !== undefined) {
  rows.push({ label: "Actual A1", calls: realRow.calls, limit: LIMITS["Actual A1"], correct: realRow.correct === "yes", cost: realRow.cost ?? 0 })
  checkCosts += (real.spent ?? 0) - (realRow.cost ?? 0)
} else {
  missing("Actual A1", realError ?? real.error ?? `not run: ${realRow?.detail ?? "no row in results.json"}`)
  checkCosts += real.spent ?? 0
}

const passed = (row) => row.correct && row.calls !== null && row.calls <= row.limit
const width = Math.max(...rows.map((row) => row.label.length))
console.log("\n== Agent regression check\n")
for (const row of rows) {
  const verdict = passed(row) ? "pass" : "FAIL"
  const why = row.problem ?? [!row.correct && "incorrect", row.calls > row.limit && `more than ${row.limit} calls`].filter(Boolean).join(", ")
  console.log(`${verdict}  ${row.label.padEnd(width)}  calls ${String(row.calls ?? "-").padStart(2)} (at most ${row.limit})  correct ${row.correct ? "yes" : "no "}  $${row.cost.toFixed(3)}${why ? `  ${why}` : ""}`)
}
const total = rows.reduce((sum, row) => sum + row.cost, 0) + checkCosts
console.log(`\nCost of the check: $${total.toFixed(3)} (runs $${(total - checkCosts).toFixed(3)}, start-up checks $${checkCosts.toFixed(3)})`)
console.log(`Results and every tool call: ${out}`)
const ok = rows.every(passed)
writeFileSync(path.join(out, "check.json"), JSON.stringify({ ok, limits: LIMITS, rows, cost: total, checkCosts }, null, 2))
console.log(ok ? "\nbench:check passed" : "\nbench:check FAILED")
process.exit(ok ? 0 : 1)
