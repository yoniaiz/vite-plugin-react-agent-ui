import { expect, type Page, test } from "@playwright/test"
import type { ApprovalRequest, OperateResult } from "@agent-ui/types"
import type { Bridge } from "@agent-ui/bridge"
import { installModelContext } from "../../../bridge/test/specs/model-context"

type Probe = Window & { agentUI?: Bridge; __bridgeAtStart?: boolean; __asked?: ApprovalRequest[]; __marker?: string }

const ENGINE = /engine|reader\.ts|user-event|dom-accessibility-api/

const steps = [
  { target: "Project name", do: "fill", value: "Atlas" },
  { target: "Plan", do: "choose", value: "Team" },
  { target: "Alerts", do: "toggle", value: true },
  { target: "Save", do: "press" },
]

async function open(page: Page, query = "") {
  await page.goto(`/${query}`)
  await page.waitForSelector("body[data-mounted]")
}

const loaded = (page: Page) =>
  page.evaluate((pattern) => performance.getEntriesByType("resource").some((entry) => new RegExp(pattern).test(entry.name)), ENGINE.source)

test("the bridge is on the page before the app's own code runs, with no import in the app", async ({ page }) => {
  await open(page)
  const state = await page.evaluate(() => {
    const probe = window as Probe
    return { atStart: probe.__bridgeAtStart, tools: probe.agentUI?.tools.map((tool) => tool.name) }
  })
  expect(state).toEqual({ atStart: true, tools: ["run", "see_screen", "find"] })
})

test("nothing heavy loads until the first call, and the first call works without a reload", async ({ page }) => {
  await open(page)
  expect(await loaded(page)).toBe(false)
  await page.evaluate(() => ((window as Probe).__marker = "same page"))
  const result = (await page.evaluate((steps) => (window as Probe).agentUI!.operate({ steps }), steps)) as OperateResult
  expect(result.ok).toBe(true)
  await expect(page.getByTestId("saved")).toHaveText(JSON.stringify({ name: "Atlas", plan: "Team", alerts: true }))
  expect(await page.evaluate(() => (window as Probe).__marker)).toBe("same page")
  expect(await loaded(page)).toBe(true)
})

test("an app gives its approval function at runtime through the optional import", async ({ page }) => {
  await open(page, "?approve")
  await page.evaluate((steps) => (window as Probe).agentUI!.operate({ steps }), steps)
  const asked = await page.evaluate(() => (window as Probe).__asked!.map((request) => request.target))
  expect(asked).toEqual(["Project name", "Plan", "Alerts", "Save"])
})

test("with the browser's WebMCP API, the tools register once the app sets its approval function", async ({ page }) => {
  await page.addInitScript(installModelContext)
  await open(page)
  const names = () =>
    page.evaluate(async () =>
      (await (document as unknown as { modelContext: { getTools(): Promise<{ name: string }[]> } }).modelContext.getTools()).map(
        (tool) => tool.name
      )
    )
  expect(await names()).toEqual([])
  await page.evaluate(() => (window as Probe).agentUI!.setApprover(() => true))
  expect(await names()).toEqual(["run", "see_screen", "find"])
})
