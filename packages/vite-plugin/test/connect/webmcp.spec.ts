import { expect, test, type Page } from "@playwright/test"
import { installModelContext } from "../../../bridge/test/specs/model-context.ts"

type Asked = { source: string; target: string; confirm?: string }
type Context = {
  getTools(): Promise<{ name: string; annotations?: Record<string, boolean> }[]>
  executeTool(tool: unknown, input: object): Promise<string>
}

declare global {
  interface Window {
    __webmcpAsked: Asked[]
  }
}

const SAVE = { script: 'await toggle("Email alerts", false); await choose("Plan", "Team"); await press("Save"); return "saved"' }
const DELETE = { script: 'await press("Delete account"); return "deleted"' }
const LISTED = ["find", "run", "see_screen"]

const saved = (page: Page) => page.getByTestId("saved").textContent().then((text) => JSON.parse(text ?? "{}"))

async function open(page: Page, answer: boolean) {
  await page.goto("/plain/")
  await page.waitForFunction(() => Array.isArray((window as { agentUI?: { tools?: unknown } }).agentUI?.tools))
  await page.evaluate((yes) => {
    window.__webmcpAsked = []
    ;(window as unknown as { agentUI: { setApprover(fn: (request: Asked) => boolean): void } }).agentUI.setApprover((request) => {
      window.__webmcpAsked.push({ source: request.source, target: request.target, ...(request.confirm ? { confirm: request.confirm } : {}) })
      return yes
    })
  }, answer)
}

const execute = (page: Page, name: string, input: object) =>
  page.evaluate(
    async ([name, input]) => {
      const context = (document as unknown as { modelContext: Context }).modelContext
      const tool = (await context.getTools()).find((entry) => entry.name === name)
      return JSON.parse(await context.executeTool(tool, input))
    },
    [name, input] as const
  )

test.describe("WebMCP through the 03 stand-in", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(installModelContext)
  })

  test("the tools register once the app sets an approver, and a call changes the app", async ({ page }) => {
    await page.goto("/plain/")
    await page.waitForFunction(() => Array.isArray((window as { agentUI?: { tools?: unknown } }).agentUI?.tools))
    expect(await page.evaluate(() => (document as unknown as { modelContext: Context }).modelContext.getTools().then((tools) => tools.length))).toBe(0)
    await open(page, true)
    const tools = await page.evaluate(() => (document as unknown as { modelContext: Context }).modelContext.getTools())
    expect(tools.map((tool) => tool.name).sort()).toEqual(LISTED)
    expect(tools.find((tool) => tool.name === "run")?.annotations).toMatchObject({ consequentialHint: true })
    const answer = await execute(page, "run", SAVE)
    expect(answer).toMatchObject({ ok: true, value: "saved" })
    expect(await saved(page)).toMatchObject({ alerts: false, plan: "Team" })
    expect(await page.evaluate(() => window.__webmcpAsked.map((asked) => asked.source))).toEqual(["webmcp", "webmcp", "webmcp"])
  })

  test("a confirm-marked step from the browser's agent is asked with the app's sentence, and a no keeps the app as it was", async ({ page }) => {
    await open(page, false)
    const answer = await execute(page, "run", DELETE)
    expect(JSON.stringify(answer)).toContain("the person said no")
    expect(await page.evaluate(() => window.__webmcpAsked)).toEqual([{ source: "webmcp", target: "Delete account", confirm: "Deletes the account for good." }])
    expect(await saved(page)).toMatchObject({ deleted: false })
  })
})
