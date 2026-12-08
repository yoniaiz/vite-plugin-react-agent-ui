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

async function onScreenTools(screen, work) {
  const { page } = await openScreen(context, lab.base, `/${screen}`)
  try {
    return await page.evaluate(work)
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

test("Radix: a submenu path moves the file from the task's words, and the step says each level it opened", async () => {
  const { answer, check } = await onScreen("menus-radix", `await press("notes.txt > Move to > Archive")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /: opened the menu "More actions", then "Move to ▸", pressed$/)
  assert.equal(check.submenu, true)
})

test("Radix: a row's context menu is opened with a right click when its menu button doesn't hold the item", async () => {
  const { answer, check } = await onScreen("menus-radix", `await press("logo.png > Duplicate")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /opened the menu of "logo\.png 88 KB Inbox" with a right click, pressed$/)
  assert.equal(check["context-menu"], true)
})

test("Radix: a button shown only by CSS :hover fails, says why, and changes nothing", async () => {
  const { answer, check } = await onScreen("menus-radix", `await press("budget.xlsx > Share")`)
  assert.equal(answer.ok, false)
  assert.match(answer.error.message, /"Share" in "budget\.xlsx 640 KB Inbox" shows only while a mouse is over it \(a CSS :hover rule\)/)
  assert.notEqual(check["hover-display"], true)
})

test("MUI: a Pin button React renders on mouse enter is pressed by pointing at the row", async () => {
  const { answer, check } = await onScreen("menus-mui", `await press("Grace Hopper > Pin")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /moved the pointer over "Grace Hopper Member", pressed$/)
  assert.equal(check["hover-js"], true)
})

test("MUI: find() points at the row that holds the name, so the Pin button React renders on hover is listed", async () => {
  const found = await onScreenTools("menus-mui", () => window.agentUI.call("find", { text: "Grace Hopper" }))
  assert.equal(found.found.length, 1, JSON.stringify(found))
  assert.match(found.found[0], /^button "Pin" row "Grace Hopper Member".*\(behind the pointer over "Grace Hopper Member"\)$/)
})

test("MUI: the note's context menu opens with a right click on its heading", async () => {
  const { answer, check } = await onScreen("menus-mui", `await press("Team note > Highlight")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /opened the menu of "Team note" with a right click, pressed$/)
  assert.equal(check["context-menu"], true)
})

test("cmdk: see_screen shows the ⌘K hint, and key() opens the palette so the command runs", async () => {
  const screen = await seeScreen("command-palette")
  assert.deepEqual(screen.keys, [`the keys "⌘ K" are shown in "Press ⌘ K to open the command menu."`])
  const { answer, check } = await onScreen("command-palette", `await key("Meta+K")\nawait press("Toggle dark mode")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].changes.join(" "), /opened dialog "Command menu"/)
  assert.equal(check["shortcut-only"], true)
})

test("cmdk: a press that finds nothing names the shortcut the page shows", async () => {
  const { answer } = await onScreen("command-palette", `await press("Toggle dark mode")`)
  assert.match(answer.error.message, /The page shows keyboard shortcuts: the keys "⌘ K" are shown in "Press ⌘ K to open the command menu\."/)
})

test("TanStack Virtual: find() scrolls the list to a contact further down and puts it back", async () => {
  const found = await onScreenTools("lists-tanstack-virtual", () => window.agentUI.call("find", { text: "Margaret Lopez" }))
  assert.equal(found.found.length, 1, JSON.stringify(found))
  assert.match(found.found[0], /target "Margaret Lopez margaret\.lopez@example\.com > Star" \(behind the list, \d+ screens down\)$/)
})
