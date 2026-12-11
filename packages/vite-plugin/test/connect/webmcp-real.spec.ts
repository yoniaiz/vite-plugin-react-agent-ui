import { expect, test, type Page } from "@playwright/test"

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

test.use({ launchOptions: { args: ["--enable-features=WebMCP"] } })

test.describe("WebMCP in this machine's Chromium, the real document.modelContext", () => {

  test("the browser lists the page's tools and runs one", async ({ page }) => {
    await page.goto("/plain/")
    expect(await page.evaluate(() => "modelContext" in document && !("modelContext" in navigator))).toBe(true)
    await open(page, true)
    const listed = await page.webmcp.tools()
    expect(listed.map((tool) => tool.name).sort()).toEqual(LISTED)
    const answer = await page.webmcp.callTool("run", SAVE)
    expect(answer).toMatchObject({ ok: true, value: "saved" })
    expect(await saved(page)).toMatchObject({ alerts: false, plan: "Team" })
    expect(await page.evaluate(() => window.__webmcpAsked.every((asked) => asked.source === "webmcp"))).toBe(true)
  })

  test("the page's own executeTool reaches the bridge the same way", async ({ page }) => {
    await open(page, true)
    expect(await execute(page, "run", SAVE)).toMatchObject({ ok: true, value: "saved" })
    expect(await saved(page)).toMatchObject({ alerts: false, plan: "Team" })
  })
})
