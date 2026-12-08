import { spawnSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdirSync, rmdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"
import { chromium } from "@playwright/test"
import { runAgent } from "../real-apps/agent.mjs"
import { openScreen, startLab } from "./lab.mjs"

const TOOL_PORT = 6742
const RUN_TIMEOUT_MS = 10 * 60_000
const SETTLE_MS = 1000
const PER_RUN_CAP_USD = 0.3
const LOCK = path.join(import.meta.dirname, "..", "..", "specs", "agent-ui", ".locks", "bench")
const LOCK_RETRY_MS = 30_000
const AGENT_SCREENS = {
  1: "selects-mui",
  2: "tables-tanstack",
  3: "dates-mui",
  4: "lists-tanstack-virtual",
  5: "menus-radix",
}

const { values: flags } = parseArgs({
  options: {
    pattern: { type: "string" },
    screen: { type: "string" },
    model: { type: "string", default: "sonnet" },
    budget: { type: "string", default: "3" },
    headless: { type: "boolean", default: true },
    out: { type: "string" },
  },
})

const budget = Number(flags.budget)
const date = new Date().toISOString().slice(0, 10)
const out = flags.out ?? path.join(import.meta.dirname, "results", `${date}-agent`)
mkdirSync(out, { recursive: true })
const token = randomUUID()
let spent = 0

async function takeLock() {
  mkdirSync(path.dirname(LOCK), { recursive: true })
  for (;;) {
    try {
      mkdirSync(LOCK)
      return () => rmdirSync(LOCK)
    } catch {
      console.log("waiting for the bench lock")
      await new Promise((resolve) => setTimeout(resolve, LOCK_RETRY_MS))
    }
  }
}

function taskFor(screen) {
  return screen.cases.map((item) => item.task).join(" ")
}

function judge(screen, checks) {
  const changes = screen.cases.filter((item) => item.expect !== "refuse")
  const refusals = screen.cases.filter((item) => item.expect === "refuse")
  const failed = screen.cases.filter((item) => checks[item.id] !== true).map((item) => `${item.id}: ${checks[item.id]}`)
  return { correct: failed.length === 0 ? "yes" : "no", failed, changes: changes.length, refusals: refusals.length }
}

const release = await takeLock()
const lab = await startLab()
const browser = await chromium.launch({ headless: flags.headless })
const rows = []
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page: first } = await openScreen(context, lab.base, "/")
  const screens = await first.evaluate(() => window.__lab.screens())
  await first.close()
  const patterns = [...new Set(screens.map((screen) => screen.pattern))].filter((pattern) => !flags.pattern || flags.pattern.split(",").map(Number).includes(pattern))
  const byId = (id) => {
    const found = screens.find((item) => item.id === id)
    if (!found) throw new Error(`no screen ${id}`)
    return found
  }
  const chosen = flags.screen
    ? flags.screen.split(",").map(byId)
    : patterns.map((pattern) => screens.find((item) => item.id === AGENT_SCREENS[pattern]) ?? screens.find((item) => item.pattern === pattern))

  for (const screen of chosen) {
    const { pattern } = screen
    const task = taskFor(screen)
    const row = { pattern, patternName: screen.patternName, screen: screen.id, library: screen.library, task }
    if (spent >= budget) {
      rows.push({ ...row, correct: "not run", detail: `budget of $${budget} spent` })
      continue
    }
    const dir = path.join(out, screen.id)
    mkdirSync(dir, { recursive: true })
    const { page, errors } = await openScreen(context, lab.base, screen.path)
    try {
      const measured = await runAgent({
        page,
        tools: "agent",
        task,
        port: TOOL_PORT,
        token,
        dir,
        model: flags.model,
        budget: Math.min(PER_RUN_CAP_USD, budget - spent),
        timeoutMs: RUN_TIMEOUT_MS,
      })
      spent += measured.cost
      await page.waitForTimeout(SETTLE_MS)
      const checks = await page.evaluate((id) => window.__lab.check(id), screen.id)
      const verdict = judge(screen, checks)
      const { cli, ...kept } = measured
      const result = { ...row, ...kept, ...verdict, correct: measured.done ? verdict.correct : "no", checks, pageErrors: errors }
      writeFileSync(path.join(dir, "run.json"), JSON.stringify({ ...result, cli: cli ?? null }, null, 2))
      rows.push(result)
      console.log(`${result.correct.padEnd(4)} ${screen.id}: ${result.calls} calls, $${result.cost.toFixed(3)}, ${result.seconds.toFixed(0)} s${verdict.failed.length ? ` | ${verdict.failed.join("; ")}` : ""}`)
      console.log(`     ${result.message.replace(/\s+/g, " ").slice(0, 300)}`)
    } catch (error) {
      const message = String(error?.stack ?? error)
      writeFileSync(path.join(dir, "run.json"), JSON.stringify({ ...row, error: message }, null, 2))
      rows.push({ ...row, correct: "error", detail: message.split("\n")[0] })
      console.log(`error ${screen.id}: ${message.split("\n")[0]}`)
    } finally {
      await page.close()
    }
    console.log(`     spent so far: $${spent.toFixed(3)}`)
  }
} finally {
  await browser.close()
  lab.stop()
  release()
}

const cliVersion = spawnSync("claude", ["--version"], { encoding: "utf8" }).stdout.trim()
const models = [...new Set(rows.flatMap((row) => row.models ?? []))]
writeFileSync(path.join(out, "results.json"), JSON.stringify({ date, model: flags.model, models, cli: cliVersion, spent, budget, rows }, null, 2))

const cell = (text) => String(text ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").slice(0, 400)
const lines = [
  `# Agent runs, ${date}`,
  "",
  `One run per pattern, Claude Code CLI ${cliVersion}, model ${flags.model} (${models.join(", ") || "unknown"}), through the page's own tools (the real-apps harness's \`runAgent\`). Spent $${spent.toFixed(3)} of $${budget}.`,
  "",
  "| Pattern | Screen | Correct | Calls | Cost | Time | Failed checks | Agent's last message |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...rows.map(
    (row) =>
      `| ${row.pattern} | ${row.screen} | ${row.correct} | ${row.calls ?? "-"} | ${row.cost === undefined ? "-" : `$${row.cost.toFixed(3)}`} | ${row.seconds === undefined ? "-" : `${row.seconds.toFixed(0)} s`} | ${cell(row.failed?.join("; ") ?? row.detail)} | ${cell(row.message)} |`
  ),
  "",
]
writeFileSync(path.join(out, "AGENT.md"), lines.join("\n"))
console.log(`\nSpent $${spent.toFixed(3)}. ${out}`)
process.exit(0)
