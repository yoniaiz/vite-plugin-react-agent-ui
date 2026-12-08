import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"
import { chromium } from "@playwright/test"
import { PROBES } from "./cases.mjs"
import { openScreen, startLab } from "./lab.mjs"

const CALL_TIMEOUT_MS = 90_000
const SETTLE_MS = 600
const ANSWER_KEPT = 3000
const NOT_FOUND = /nothing (on the page )?is called/

const { values: flags } = parseArgs({
  options: {
    screen: { type: "string" },
    all: { type: "boolean", default: false },
    out: { type: "string" },
  },
})

const date = new Date().toISOString().slice(0, 10)
const out = flags.out ?? path.join(import.meta.dirname, "results", `${date}-probe`)
mkdirSync(out, { recursive: true })

async function runScript(page, script) {
  const started = Date.now()
  const answer = await page.evaluate(
    ([script, timeout]) =>
      Promise.race([
        window.agentUI.call("run", { script }).then(
          (value) => ({ value }),
          (error) => ({ thrown: String(error?.message ?? error) })
        ),
        new Promise((resolve) => setTimeout(() => resolve({ thrown: `no answer within ${timeout} ms` }), timeout)),
      ]),
    [script, CALL_TIMEOUT_MS]
  )
  const value = answer.value ?? null
  const error = answer.thrown ?? value?.error?.message ?? value?.error ?? null
  return { ms: Date.now() - started, error: error ? String(error) : null, answer: JSON.stringify(value ?? answer).slice(0, ANSWER_KEPT) }
}

function verdict(expect, check, error) {
  if (expect === "refuse") {
    if (check !== true) return "fail"
    return error && !NOT_FOUND.test(error) ? "pass" : "partial"
  }
  return check === true ? "pass" : "fail"
}

const lab = await startLab()
const browser = await chromium.launch({ headless: true })
const rows = []
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const { page: first } = await openScreen(context, lab.base, "/")
  const screens = (await first.evaluate(() => window.__lab.screens())).filter((screen) => !flags.screen || flags.screen.split(",").includes(screen.id))
  await first.close()

  for (const screen of screens) {
    for (const item of screen.cases) {
      const scripts = PROBES[screen.id]?.[item.id] ?? []
      if (!scripts.length) {
        rows.push({ screen: screen.id, pattern: screen.pattern, case: item.id, library: item.library, result: "no probe" })
        continue
      }
      const tries = []
      for (const [index, script] of scripts.entries()) {
        const { page, errors } = await openScreen(context, lab.base, screen.path)
        const ran = await runScript(page, script)
        await page.waitForTimeout(SETTLE_MS)
        const check = (await page.evaluate((id) => window.__lab.check(id), screen.id))[item.id]
        tries.push({ variant: index === 0 ? "from the task's words" : "after a look", script, ...ran, check, result: verdict(item.expect, check, ran.error), pageErrors: errors })
        await page.close()
        if (tries.at(-1).result === "pass" && !flags.all) break
      }
      const primary = tries[0]
      const best = tries.find((attempt) => attempt.result === "pass") ?? tries.find((attempt) => attempt.result === "partial") ?? primary
      const row = {
        screen: screen.id,
        pattern: screen.pattern,
        patternName: screen.patternName,
        case: item.id,
        library: item.library,
        task: item.task,
        expect: item.expect,
        result: primary.result === "pass" ? "pass" : best.result === "pass" ? "pass after a look" : best.result,
        error: primary.error,
        check: primary.check,
        tries,
      }
      rows.push(row)
      console.log(`${row.result.padEnd(18)} ${screen.id} / ${item.id}${row.error ? `: ${row.error.split("\n")[0].slice(0, 160)}` : ""}`)
    }
  }
} finally {
  await browser.close()
  lab.stop()
}

const count = (result) => rows.filter((row) => row.result === result).length
const summary = { pass: count("pass"), passAfterLook: count("pass after a look"), partial: count("partial"), fail: count("fail"), cases: rows.length }
writeFileSync(path.join(out, "probe.json"), JSON.stringify({ date, summary, rows }, null, 2))

const cell = (text) => String(text ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").slice(0, 220)
const lines = [
  `# Probes, ${date}`,
  "",
  `No model. Each case's script from \`cases.mjs\` run through \`window.agentUI.call("run", ...)\` on a fresh load of its screen, then the screen's state check. ${summary.pass} pass, ${summary.passAfterLook} pass only after a look, ${summary.partial} partial, ${summary.fail} fail, of ${summary.cases}.`,
  "",
  "| Pattern | Screen | Case | Library | Result | First error |",
  "| --- | --- | --- | --- | --- | --- |",
  ...rows.map((row) => `| ${row.pattern} | ${row.screen} | ${row.case} | ${cell(row.library)} | ${row.result} | ${cell(row.error)} |`),
  "",
]
writeFileSync(path.join(out, "PROBES.md"), lines.join("\n"))
console.log(`\n${JSON.stringify(summary)}\n${out}`)
process.exit(0)
