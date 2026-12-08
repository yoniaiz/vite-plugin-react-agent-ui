import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import react from "@vitejs/plugin-react"
import { build, createServer, preview, type PreviewServer, type ViteDevServer } from "vite"
import type { SeeAppResult } from "@agent-ui/types"
import agentUI from "../../src/index.ts"

type Probe = Window & { agentUI: { call(name: string, input?: unknown): Promise<unknown>; tools: { name: string }[] }; __marker?: string }

const here = path.dirname(fileURLToPath(import.meta.url))
const demo = path.resolve(here, "../../../../apps/demo")
const configFile = path.resolve(here, "../demo.config.ts")
const ports = { preview: 6127, dev: 6128 }

const SCREENS: [string, string][] = [
  ["/ DashboardScreen", "link View all"],
  ["/invoices InvoicesScreen", "textbox Search invoices"],
  ["/invoices/:id (params id) InvoiceDetailScreen", "textbox Amount, Due date, Note; select Status"],
  ["/transactions Transactions", "select Transaction type"],
  ["/customers CustomersScreen", "button New customer"],
  ["/customers/new NewCustomerScreen", "textbox Company, Contact name, Email; select Country; button Cancel, Create customer"],
  ["/settings/profile ProfileSettings", "textbox Name, Email, Password, Card number; button Save profile"],
  ["/settings/notifications NotificationSettings", "switch Weekly digest, Deploy failures, Invoice paid, New customer"],
  ["/settings/team TeamSettings", "menuitem Make admin, Make member, Remove from team"],
  ["/support SupportChatScreen", "textbox Type a message"],
]

const seeApp = (page: Page, input: unknown = {}) =>
  page.evaluate((input) => (window as unknown as Probe).agentUI.call("see_app", input), input) as Promise<SeeAppResult>

async function opened(page: Page, url: string) {
  await page.goto(url)
  await page.getByRole("heading", { level: 1 }).first().waitFor()
}

test.describe("the demo app's production build", () => {
  let server: PreviewServer

  test.beforeAll(async () => {
    await build({ configFile, mode: "map", logLevel: "silent" })
    server = await preview({ configFile, mode: "map", preview: { port: ports.preview, strictPort: true }, logLevel: "silent" })
  })

  test.afterAll(async () => {
    await new Promise((resolve) => server.httpServer.close(resolve))
  })

  test("carries the map in its own chunk, loaded only when an agent asks", async ({ page }) => {
    await opened(page, `http://localhost:${ports.preview}/`)
    const loadedMap = () =>
      page.evaluate(() => performance.getEntriesByType("resource").some((entry) => /\/app-map-[^/]+\.js$/.test(entry.name)))
    expect(await loadedMap()).toBe(false)
    await seeApp(page)
    expect(await loadedMap()).toBe(true)
  })

  test("lists every screen with its main controls", async ({ page }) => {
    await opened(page, `http://localhost:${ports.preview}/`)
    const { screens, note } = await seeApp(page)
    expect(note).toContain("labels that come from translations or from data are not listed by name")
    for (const [screen, controls] of SCREENS) {
      const line = screens!.find((item) => item.startsWith(`${screen}:`))
      expect(line, screen).toBeDefined()
      expect(line).toContain(controls)
    }
  })

  test("finds a control's label on screens never opened, and gives one screen in detail", async ({ page }) => {
    await opened(page, `http://localhost:${ports.preview}/`)
    const digest = await seeApp(page, { text: "weekly digest" })
    expect(digest.found).toEqual([
      '/settings/notifications NotificationSettings: switch "Weekly digest" in Email; switch "Weekly digest" in Slack. Go: go("/settings/notifications")',
    ])
    const note = await seeApp(page, { text: "invoice note" })
    expect(note.found?.[0]).toContain('/invoices/:id InvoiceDetailScreen: textbox "Note" in Edit invoice. Go: go("/invoices/:id", { id: "…" })')
    const detail = await seeApp(page, { screen: "/settings/team" })
    expect(detail.screen).toContain('Team members: button {`Actions for ${member.name}`} (from data), menuitem "Make admin", menuitem "Make member", menuitem "Remove from team"')
    expect(await page.evaluate(() => location.pathname)).toBe("/")
    const visited = await page.evaluate(() => performance.getEntriesByType("resource").some((entry) => /Notification|TeamSettings/.test(entry.name)))
    expect(visited).toBe(false)
  })
})

test.describe("the dev server", () => {
  let server: ViteDevServer
  let root: string

  test.beforeAll(async () => {
    // vite build() earlier in this process sets NODE_ENV to production, which turns off React Fast Refresh for a later dev server.
    process.env.NODE_ENV = "development"
    root = mkdtempSync(path.join(here, "../../.test-tmp-demo-"))
    cpSync(path.join(demo, "src"), path.join(root, "src"), { recursive: true })
    for (const file of ["index.html", "postcss.config.cjs"]) cpSync(path.join(demo, file), path.join(root, file))
    writeFileSync(
      path.join(root, "tsconfig.json"),
      JSON.stringify({ extends: path.resolve(demo, "../../tsconfig.base.json"), compilerOptions: { types: ["vite/client"] }, include: ["src"] })
    )
    symlinkSync(path.join(demo, "node_modules"), path.join(root, "node_modules"))
    server = await createServer({
      configFile: false,
      root,
      plugins: [react(), agentUI()],
      cacheDir: path.join(root, ".vite"),
      optimizeDeps: { entries: ["index.html", "src/**/*.tsx"] },
      server: { port: ports.dev, strictPort: true },
      logLevel: "silent",
    })
    await server.listen()
  })

  test.afterAll(async () => {
    await server?.close()
    if (root) rmSync(root, { recursive: true, force: true })
  })

  test("updates the map when a screen is edited, without a restart or a reload", async ({ page }) => {
    test.setTimeout(150_000)
    await opened(page, `http://localhost:${ports.dev}/settings/notifications`)
    await page.waitForLoadState("networkidle")
    await opened(page, `http://localhost:${ports.dev}/`)
    await page.waitForLoadState("networkidle")
    await page.evaluate(() => ((window as unknown as Probe).__marker = "kept"))
    const before = await seeApp(page, { text: "quarterly report" })
    expect(before.found).toEqual([])
    const file = path.join(root, "src/screens/settings/NotificationSettings.tsx")
    writeFileSync(file, readFileSync(file, "utf8").replace('label: "New customer"', 'label: "Quarterly report"'))
    await expect
      .poll(async () => (await seeApp(page, { text: "quarterly report" })).found?.[0], { timeout: 15_000 })
      .toBe('/settings/notifications NotificationSettings: switch "Quarterly report" in Email; switch "Quarterly report" in Slack. Go: go("/settings/notifications")')
    expect(await page.evaluate(() => (window as unknown as Probe).__marker)).toBe("kept")
    expect(server.httpServer?.listening).toBe(true)
  })

  test("a map update with no screens takes see_app away instead of listing an empty map", async ({ page }) => {
    await opened(page, `http://localhost:${ports.dev}/`)
    await page.waitForLoadState("networkidle")
    const names = () => page.evaluate(() => (window as unknown as Probe).agentUI.tools.map((tool) => tool.name))
    expect(await names()).toContain("see_app")
    server.ws.send({
      type: "custom",
      event: "agent-ui:app-map",
      data: { note: "", routers: [], base: "/", screens: [], unseen: { routes: 0, translated: 0, dynamic: 0 } },
    })
    await expect.poll(names).not.toContain("see_app")
  })

  // Rendering is phase 2 and not wired in: see specs/agent-ui/phase-2-rendering.md.
  test.skip("updates see the design when a component's props are edited, without a restart or a reload", async ({ page }) => {
    test.setTimeout(150_000)
    await opened(page, `http://localhost:${ports.dev}/`)
    await page.waitForLoadState("networkidle")
    await page.evaluate(() => ((window as unknown as Probe).__marker = "design"))
    const detail = () => page.evaluate(() => (window as unknown as Probe).agentUI.call("see_design", { name: "SectionCard" })) as Promise<string>
    expect(await detail()).not.toContain("footnote")
    const file = path.join(root, "src/components/SectionCard.tsx")
    writeFileSync(
      file,
      readFileSync(file, "utf8").replace("  padded?: boolean;\n", '  padded?: boolean;\n  /** Small print under the card. */\n  footnote?: "none" | "short" | "long";\n')
    )
    await expect.poll(detail, { timeout: 15_000 }).toContain('footnote?: "none" | "short" | "long" · Small print under the card.')
    expect(await page.evaluate(() => (window as unknown as Probe).__marker)).toBe("design")
    expect(server.httpServer?.listening).toBe(true)
  })
})
