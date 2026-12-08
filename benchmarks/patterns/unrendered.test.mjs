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

async function seeScreen(screen) {
  const { page } = await openScreen(context, lab.base, `/${screen}`)
  try {
    return await page.evaluate(() => window.agentUI.call("see_screen", {}))
  } finally {
    await page.close()
  }
}

test("TanStack Virtual: a contact 1,235 rows down is starred from the task's words", async () => {
  const { answer, check } = await onScreen("lists-tanstack-virtual", `await press("Margaret Lopez > Star")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /^button "Margaret Lopez margaret\.lopez@example\.com > Star": scrolled the list \d+ screens down, pressed$/)
  assert.equal(check["unrendered-row"], true)
})

test("TanStack Virtual: rows are named by their text, and see_screen says the list shows only the rows in view", async () => {
  const screen = await seeScreen("lists-tanstack-virtual")
  assert.ok(screen.controls[0].startsWith(`button "Star" row "Ada Lovelace ada.lovelace@example.com"`), screen.controls[0])
  assert.deepEqual(screen.lists, ["a list shows only the rows in view; a step that names another row scrolls to it"])
})

test("TanStack Virtual: data() reads the module-level contacts", async () => {
  const { answer } = await onScreen("lists-tanstack-virtual", `const people = await data("contacts")\nreturn people.length`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.value, 1500)
})

test("react-window: invoice 2,345 of 3,000 is paid, and the step says which row it reached", async () => {
  const { answer, check } = await onScreen("lists-react-window", `await press("INV-12345 > Mark paid")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `button "INV-12345 $ 782 > Mark paid": scrolled the list to row 2,345 of 3,000, pressed`)
  assert.equal(check["unrendered-row"], true)
})

test("react-window: see_screen says which rows of 3,000 are on the page", async () => {
  const screen = await seeScreen("lists-react-window")
  assert.deepEqual(screen.lists, ["rows 1-13 of 3,000 are on the page; a step that names another reaches it"])
})

test("IntersectionObserver feed: post 87 is liked, loading more as it scrolls", async () => {
  const { answer, check } = await onScreen("lists-feed", `await press("Post #87 > Like")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /scrolled the list "Posts" \d+ screens down, loading more 4 times, pressed$/)
  assert.equal(check["infinite-scroll"], true)
})

test("Load more: comment 45 is reported, and the feed beside it is left alone", async () => {
  const { answer, check } = await onScreen("lists-feed", `await press("Comment #45 > Report")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `button "Comment # 45 > Comments > Report": pressed "Load more" 4 times, pressed`)
  assert.equal(check["load-more"], true)
  assert.equal(answer.steps[0].changes?.some((change) => /Post #/.test(change)) ?? false, false)
})

test("Load more pressed by hand waits while it reads Loading…", async () => {
  const { answer, check } = await onScreen("lists-feed", `for (let i = 0; i < 4; i++) await press("Load more")\nawait press("Comment #45 > Report")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(check["load-more"], true)
})

test("MUI X tree: a file under two closed branches is opened by its path", async () => {
  const { answer, check } = await onScreen("tree", `await press("Finance > 2026 > budget-q4.xlsx")\nawait press("Open file")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `tree item "Finance > 2026 > budget-q4.xlsx": opened tree item "Finance" > tree item "2026", pressed`)
  assert.equal(check["closed-branch"], true)
})

test("Chart.js: data() reads the chart's data prop, found by its words", async () => {
  const { answer, check } = await onScreen(
    "canvas-chart",
    `const chart = await data("revenue")\nconst values = chart.datasets[0].data\nawait choose("Focus month", chart.labels[values.indexOf(Math.max(...values))])`
  )
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(check["read-canvas-data"], true)
})
