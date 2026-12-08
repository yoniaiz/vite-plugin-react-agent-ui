import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import react from "@vitejs/plugin-react"
import { createServer, type ViteDevServer } from "vite"
import type { RunResult, SeeAppResult } from "@agent-ui/types"
import agentUI from "../../src/index.ts"

type Probe = Window & {
  agentUI: { call(name: string, input?: unknown): Promise<unknown>; tools: { name: string }[] }
  __loaderCalls?: { project: number }
  __marker?: string
}

const FIXTURES = [
  { name: "rr-data", port: 6124, project: "/projects/:projectId", loader: true },
  { name: "rr-browser", port: 6125, project: "/projects/:projectId", loader: false },
  { name: "tanstack", port: 6126, project: "/projects/$projectId", loader: true },
]

const call = <T>(page: Page, tool: string, input: unknown = {}) =>
  page.evaluate(([tool, input]) => (window as unknown as Probe).agentUI.call(tool as string, input), [tool, input] as const) as Promise<T>

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

for (const fixture of FIXTURES) {
  test.describe(fixture.name, () => {
    let server: ViteDevServer
    const url = `http://localhost:${fixture.port}`

    test.beforeAll(async () => {
      server = await createServer({
        configFile: false,
        root: fileURLToPath(new URL(`../../fixtures/${fixture.name}`, import.meta.url)),
        // Servers with different roots that share one optimizer cache replace each other's deps mid-load.
        cacheDir: fileURLToPath(new URL(`../../node_modules/.vite-test/${fixture.name}`, import.meta.url)),
        plugins: [react(), agentUI()],
        server: { port: fixture.port, strictPort: true },
        logLevel: "silent",
      })
      await server.listen()
    })

    test.afterAll(async () => {
      await server.close()
    })

    test.beforeEach(async ({ page }) => {
      await page.goto(`${url}/`)
      await page.getByRole("heading", { name: "Home" }).waitFor()
    })

    test("see_app lists every screen: nested, with a param, and the lazy one", async ({ page }) => {
      const tools = await page.evaluate(() => (window as unknown as Probe).agentUI.tools.map((tool) => tool.name))
      expect(tools).toEqual(["run", "see_screen", "find", "see_app"])
      const answer = await call<SeeAppResult>(page, "see_app")
      expect(answer.note).toContain("read from the app's code")
      const lines = answer.screens!.join("\n")
      expect(lines).toContain("/settings/notifications Notifications: headings Notifications, Email, Slack; checkbox Weekly digest, Deploy failures")
      expect(lines).toContain(`${fixture.project} (params projectId) Project`)
      expect(lines).toContain("/reports")
      expect(lines).toContain("select Date range")
    })

    test("search finds a control on a screen not opened yet, with how to get there", async ({ page }) => {
      const answer = await call<SeeAppResult>(page, "see_app", { text: "slack weekly digest" })
      expect(answer.found).toEqual([
        '/settings/notifications Notifications: checkbox "Weekly digest" in Notifications > Slack. Go: go("/settings/notifications"); linked from "Notifications" on /#Layout',
      ])
      expect(await page.evaluate(() => location.pathname)).toBe("/")
    })

    test("go moves through the app's router to a nested screen without a reload, and the next step works there", async ({ page }) => {
      await page.evaluate(() => ((window as unknown as Probe).__marker = "kept"))
      const result = await run(page, 'await go("Settings > Notifications")\nawait toggle("Slack > Weekly digest", true)')
      expect(result.error).toBeUndefined()
      expect(result.steps[0].did).toBe('went to "/settings/notifications" (Notifications) through the app\'s router')
      expect(await page.evaluate(() => [location.pathname, (window as unknown as Probe).__marker])).toEqual(["/settings/notifications", "kept"])
      await expect(page.getByRole("region", { name: "Slack" }).getByRole("checkbox", { name: "Weekly digest" })).toBeChecked()
    })

    test("go fills a param, and the route's loader runs once", async ({ page }) => {
      const result = await run(page, `await go(${JSON.stringify(fixture.project)}, { projectId: "42" })\nawait press("Archive project")`)
      expect(result.error).toBeUndefined()
      expect(await page.evaluate(() => location.pathname)).toBe("/projects/42")
      await expect(page.getByText("Loaded project 42")).toBeVisible()
      if (fixture.loader) expect(await page.evaluate(() => (window as unknown as Probe).__loaderCalls!.project)).toBe(1)
      const missing = await run(page, `await go(${JSON.stringify(fixture.project)})`)
      expect(missing.error?.message).toContain(`needs projectId: go(${JSON.stringify(fixture.project)}, { projectId: "…" })`)
    })

    test("go reaches a lazily loaded screen", async ({ page }) => {
      const result = await run(page, 'await go("Reports")\nreturn await choose("Date range", "This month")')
      expect(result.error).toBeUndefined()
      expect(result.value).toBe("This month")
    })

    test("the app's own guard runs: going to /admin ends on /login, and the answer says so", async ({ page }) => {
      const result = await run(page, 'await go("/admin")')
      expect(result.steps[0].did).toBe('went to "/admin" through the app\'s router, and the app sent it on to "/login"')
      await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible()
    })

    test("a step naming a control on another screen fails with the screen that holds it", async ({ page }) => {
      const result = await run(page, 'await toggle("Slack > Weekly digest", true)')
      expect(result.error?.message).toContain(
        'The app map has it on another screen: /settings/notifications (checkbox "Weekly digest" in Notifications > Slack): go("/settings/notifications")'
      )
    })

    test("the browser's back and forward work after go", async ({ page }) => {
      await run(page, 'await go("Reports")')
      await page.getByRole("heading", { name: "Reports" }).waitFor()
      await page.evaluate(() => history.back())
      await expect(page.getByRole("heading", { name: "Home" })).toBeVisible()
      await page.evaluate(() => history.forward())
      await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible()
    })
  })
}
