import { expect, type Page, test } from "@playwright/test"
import { isCorrect } from "../harness/task.mjs"

type Probe = Window & {
  __agent: { call(name: string, input: unknown): Promise<{ ok: boolean }> }
  __agentTools: { name: string }[]
  __saved: unknown[]
}

const cases = [
  { task: "line-item", right: 'await press("Remove 4")', wrong: 'await press("Remove 2")' },
  { task: "activity-note", right: 'await press("Delete 2")', wrong: 'await press("Delete 1")\nawait press("Delete invoice")' },
  { task: "shipping-city", right: 'await fill("City 2", "Lyon")', wrong: 'await fill("City 1", "Lyon")' },
]

async function open(page: Page) {
  await page.goto("/?screen=invoice-editor&agent")
  await page.waitForSelector("body[data-mounted]")
}

const saved = (page: Page) => page.evaluate(() => (window as unknown as Probe).__saved)
const run = (page: Page, script: string) =>
  page.evaluate((script) => (window as unknown as Probe).__agent.call("run", { script }), script)

test("the page has the plugin's tools", async ({ page }) => {
  await open(page)
  expect(await page.evaluate(() => (window as unknown as Probe).__agentTools.map((tool) => tool.name))).toEqual([
    "run",
    "see_screen",
    "find",
    "see_app",
  ])
})

for (const { task, right, wrong } of cases) {
  test(`${task}: the check refuses the untouched page and accepts the task done`, async ({ page }) => {
    await open(page)
    expect(isCorrect(task, await saved(page))).toBe(false)
    expect((await run(page, right)).ok).toBe(true)
    await expect.poll(async () => isCorrect(task, await saved(page))).toBe(true)
  })

  test(`${task}: the check refuses the look-alike control`, async ({ page }) => {
    await open(page)
    expect((await run(page, wrong)).ok).toBe(true)
    await page.waitForTimeout(300)
    expect(isCorrect(task, await saved(page))).toBe(false)
  })
}

test("each task's check refuses the other tasks done", async ({ page }) => {
  await open(page)
  await run(page, cases.map((item) => item.right).join("\n"))
  await page.waitForTimeout(300)
  for (const { task } of cases) expect(isCorrect(task, await saved(page))).toBe(false)
})
