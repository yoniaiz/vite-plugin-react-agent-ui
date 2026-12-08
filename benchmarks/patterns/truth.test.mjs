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

test("MUI X DataGrid: press on a column header sorts by it, not Select all rows", async () => {
  const { answer, check } = await onScreen("tables-mui-x", `await press("Amount")\nawait press("Amount")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.deepEqual(dids(answer), [
    `column header "Amount": pressed; the column is now sorted ascending`,
    `column header "Amount": pressed; the column is now sorted descending`,
  ])
  assert.equal(check.sort, true)
})

for (const screen of ["selects-mantine", "selects-react-select"]) {
  test(`${screen}: fill on an async combobox waits for its options and picks the match`, async () => {
    const { answer, check } = await onScreen(screen, `await fill("Assignee", "Grace Hopper")`)
    assert.equal(answer.ok, true, answer.error?.message)
    assert.match(answer.steps[0].did, /picked the option "Grace Hopper"/)
    assert.equal(check.async, true)
  })

  test(`${screen}: fill with no matching suggestion says none was picked`, async () => {
    const { answer, check } = await onScreen(screen, `await fill("Assignee", "Nobody Atall")`)
    assert.doesNotMatch(answer.steps[0]?.did ?? "", /: filled "Nobody Atall"$/)
    assert.match(answer.steps[0].did, /no option for it, so none was picked/)
    assert.notEqual(check.async, true)
  })
}

test("Radix submenu: the item really runs", async () => {
  const { answer, check } = await onScreen("menus-radix", `await press("notes.txt > More actions")\nawait press("Move to")\nawait press("Archive")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.ok(answer.steps[2].changes.includes(`row "notes.txt 4 KB Inbox" now reads "notes.txt 4 KB Archive"`), JSON.stringify(answer.steps[2]))
  assert.equal(check.submenu, true)
})

test("MUI X tree: pressing a closed branch opens it, and the file can be opened", async () => {
  const { answer, check } = await onScreen("tree", `await press("Finance")\nawait press("2026")\nawait press("budget-q4.xlsx")\nawait press("Open file")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /it is now open/)
  assert.equal(check["closed-branch"], true)
})

test("react-hook-form wizard: Next blocked by validation fails with the field's error", async () => {
  const { answer, check } = await onScreen(
    "wizard",
    `await fill("Full name", "Ada Lovelace")\nawait fill("Email", "ada@example.com")\nawait press("Next")\nawait fill("Date of birth", "1990-04-12")\nawait fill("Phone", "555-0100")\nawait press("Next")\nawait press("Submit")`
  )
  assert.equal(answer.ok, false)
  assert.equal(answer.error.step, 6)
  assert.match(answer.error.message, /pressing "Next" didn't go on: .*"Date of birth" says "Use DD\/MM\/YYYY"/)
  assert.notEqual(check.complete, true)
})

test("real-time list: a change the server undoes is reported as not held", async () => {
  const { answer, check } = await onScreen("live-list", `await toggle("A-102", true)`)
  assert.equal(answer.ok, false)
  assert.match(answer.error.message, /"A-102 Berlin > Rush" went back to off after step 1 set it to on/)
  assert.equal(check["server-revert"], true)
})

test("TanStack Table with Radix checkboxes: a toggle that took is reported as taken", async () => {
  const { answer, check } = await onScreen("tables-tanstack", `await toggle("TASK-8002", true)\nawait toggle("TASK-8005", true)`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.deepEqual(dids(answer).map((did) => did.replace(/^.*: /, "")), ["turned on", "turned on"])
  assert.equal(check.selection, true)
})
