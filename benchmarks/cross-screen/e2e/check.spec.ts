import { expect, type Page, test } from "@playwright/test"
import { isCorrect } from "../harness/task.mjs"

type Probe = Window & {
  __agent: { call(name: string, input: unknown): Promise<{ ok: boolean }> }
  __agentTools: { name: string }[]
  __saved: unknown[]
}

const reference = `await go("Settings > Notifications")
await toggle("Slack > Weekly digest", true)
await toggle("Slack > Deploy failures", false)
await go("Invoices")
await press("INV-1009")
await fill("Note", "Called customer")
await press("Save changes")`

async function open(page: Page) {
  await page.goto("/?screen=dashboard&agent")
  await page.waitForSelector("body[data-mounted]")
}

const saved = (page: Page) => page.evaluate(() => (window as unknown as Probe).__saved)

test("the agent row starts on the Dashboard with the plugin's tools", async ({ page }) => {
  await open(page)
  expect(await page.evaluate(() => [location.pathname, (window as unknown as Probe).__agentTools.map((tool) => tool.name)])).toEqual([
    "/",
    ["run", "see_screen", "find", "see_app"],
  ])
})

test("the check accepts the task done and refuses it undone or half done", async ({ page }) => {
  await open(page)
  expect(isCorrect(await saved(page))).toBe(false)
  const half = await page.evaluate(
    (script) => (window as unknown as Probe).__agent.call("run", { script }),
    'await go("Settings > Notifications")\nawait toggle("Slack > Weekly digest", true)'
  )
  expect(half.ok).toBe(true)
  expect(isCorrect(await saved(page))).toBe(false)
  const result = await page.evaluate((script) => (window as unknown as Probe).__agent.call("run", { script }), reference)
  expect(result.ok).toBe(true)
  await expect.poll(async () => isCorrect(await saved(page))).toBe(true)
})

test("the check refuses a change to anything else", async ({ page }) => {
  await open(page)
  await page.evaluate(
    (script) => (window as unknown as Probe).__agent.call("run", { script }),
    `${reference}\nawait go("Settings > Notifications")\nawait toggle("Email > Invoice paid", false)`
  )
  await page.waitForTimeout(600)
  expect(isCorrect(await saved(page))).toBe(false)
})
