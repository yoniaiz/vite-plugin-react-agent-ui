import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { chromium } from "@playwright/test"
import { BASE, openScreen, startLab } from "./lab.mjs"

const CALL_TIMEOUT_MS = 90_000
const SETTLE_MS = 600

let lab
let browser
let context

async function running() {
  try {
    return (await fetch(BASE, { signal: AbortSignal.timeout(2000) })).ok
  } catch {
    return false
  }
}

before(async () => {
  lab = (await running()) && process.env.LAB_RUNNING ? { base: BASE, stop() {} } : await startLab(() => {})
  browser = await chromium.launch({ headless: true })
  context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
})

after(async () => {
  await browser?.close()
  lab?.stop()
})

async function onScreen(screen, script) {
  const { page } = await openScreen(context, lab.base, `/${screen}`)
  try {
    const answer = await page.evaluate(
      ([script, timeout]) =>
        Promise.race([
          window.agentUI.call("run", { script }),
          new Promise((resolve) => setTimeout(() => resolve({ ok: false, error: { message: `no answer within ${timeout} ms` } }), timeout)),
        ]),
      [script, CALL_TIMEOUT_MS]
    )
    await page.waitForTimeout(SETTLE_MS)
    const check = await page.evaluate((id) => window.__lab.check(id), screen)
    return { answer, check }
  } finally {
    await page.close()
  }
}

const dids = (answer) => answer.steps.map((step) => step.did)

test("MUI X DataGrid: an editable cell is filled from the task's words", async () => {
  const { answer, check } = await onScreen("tables-mui-x", `await fill("1002 > Amount", "250")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /^cell "1002 Ken Thompson 77 Pending no > Amount": opened the cell's editor, filled "250" and committed it; the cell reads "250"$/)
  assert.equal(check["inline-edit"], true)
})

test("MUI X DataGrid: row checkboxes keep their label, with the row as place", async () => {
  const { answer, check } = await onScreen("tables-mui-x", `await toggle("1003 > Select row", true)\nawait toggle("1007 > Select row", true)`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(check.selection, true)
})

test("MUI X DataGrid: a row menu on a later page is reached by paging", async () => {
  const { answer, check } = await onScreen("tables-mui-x", `await press("1046 > Archive")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /turned 4 pages on in the table/)
  assert.equal(check["row-action"], true)
})

test("MUI X DataGrid: choose sorts a column to the direction asked", async () => {
  const { answer, check } = await onScreen("tables-mui-x", `await choose("Amount", "descending")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /the column is now sorted descending$/)
  assert.equal(check.sort, true)
})

test("TanStack Table: Radix row checkboxes from the task's words", async () => {
  const { answer, check } = await onScreen("tables-tanstack", `await toggle("TASK-8002 > Select row", true)\nawait toggle("TASK-8005 > Select row", true)`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.deepEqual(dids(answer), [`checkbox "TASK-8002 Write onboarding In progress Medium > Select row": turned on`, `checkbox "TASK-8005 Ship invoice PDF Todo Medium > Select row": turned on`])
  assert.equal(check.selection, true)
})

test("TanStack Table: Previous/Next beside \"Page 1 of 6\" pages to the row menu", async () => {
  const { answer, check } = await onScreen("tables-tanstack", `await press("TASK-8047 > Archive")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /turned 4 pages on in the table/)
  assert.equal(check["row-action"], true)
})

test("real-time list: a repeated label in a row resolves to that row's control", async () => {
  const { answer, check } = await onScreen("live-list", `await toggle("A-102 > Rush", true)`)
  assert.equal(answer.ok, false)
  assert.match(answer.error.message, /"A-102 Berlin > Rush" went back to off after step 1 set it to on/)
  assert.equal(check["server-revert"], true)
})
