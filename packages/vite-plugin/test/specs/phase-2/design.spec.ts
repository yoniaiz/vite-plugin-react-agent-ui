import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { build, preview, type PreviewServer } from "vite"

type Probe = Window & { agentUI: { call(name: string, input?: unknown): Promise<unknown>; tools: { name: string }[] } }

const here = path.dirname(fileURLToPath(import.meta.url))
const configFile = path.resolve(here, "../../demo.config.ts")
const ports = { design: 6129, exclude: 6130 }
const EXCLUDED = ["SectionCard", "PageHeader", "StatusBadge", "AppLayout"]

const seeDesign = (page: Page, input: unknown = {}) =>
  page.evaluate((input) => (window as unknown as Probe).agentUI.call("see_design", input), input) as Promise<string>

const loaded = (page: Page) =>
  page.evaluate(() => performance.getEntriesByType("resource").filter((entry) => /\/design-[^/]+\.js$/.test(entry.name)).length)

async function served(mode: string, port: number) {
  await build({ configFile, mode, logLevel: "silent" })
  return preview({ configFile, mode, preview: { port, strictPort: true }, logLevel: "silent" })
}

async function opened(page: Page, url: string) {
  await page.goto(url)
  await page.getByRole("heading", { level: 1 }).first().waitFor()
}

test.describe("see the design in the demo app's production build", () => {
  let server: PreviewServer

  test.beforeAll(async () => {
    server = await served("design", ports.design)
  })

  test.afterAll(async () => {
    await new Promise((resolve) => server.httpServer.close(resolve))
  })

  test("is listed with the other tools and loads its chunks only on the first call", async ({ page }) => {
    await opened(page, `http://localhost:${ports.design}/`)
    expect(await page.evaluate(() => (window as unknown as Probe).agentUI.tools.map((tool) => tool.name))).toEqual([
      "run",
      "see_screen",
      "find",
      "see_app",
      "see_design",
      "wait_event",
    ])
    expect(await loaded(page)).toBe(0)
    await seeDesign(page)
    expect(await loaded(page)).toBe(2)
  })

  test("first answer: the most used building blocks with an example from the source, tokens and pointers", async ({ page }) => {
    await opened(page, `http://localhost:${ports.design}/`)
    const first = await seeDesign(page)
    expect(first).toMatch(/^# The app's design\n/)
    expect(first).toContain("Table · @mantine/core · 5 uses in 5 files")
    expect(first).toContain('e.g. src/screens/Customers.tsx:34\n    <Table verticalSpacing="sm" highlightOnHover>')
    expect(first).toMatch(/SectionCard · app, src\/components\/SectionCard\.tsx · 16 uses in 9 files\n  props: title: string, description\?: string/)
    expect(first).toContain("--app-brand: #4155f0")
    expect(first).toContain('see_design({ text: "words" }) finds others; see_design({ name: "Name" })')
    expect(first.endsWith("What is on screen now: see_screen. The other screens: see_app.")).toBe(true)
    expect(first.length / 4).toBeLessThan(2_500)
    const app = (await page.evaluate(() => (window as unknown as Probe).agentUI.call("see_app"))) as { note: string }
    expect(app.note).toContain("see_design: the app's building blocks")
    const screen = (await page.evaluate(() => (window as unknown as Probe).agentUI.call("see_screen"))) as { note: string }
    expect(screen.note).toBe(
      "Only what is on screen now. data is what the app's components hold, as shape, and actions are the app's own functions, the most relevant first; moreData and moreActions count the rest. In run, data(words) reads any data whole, actions(words) lists more actions and act(name, ...args) calls one; ×N means N components have it, named like Row, Row#2. see_app: the other screens and how to reach them. see_design: the app's building blocks, to write new UI with."
    )
  })

  test("search by words and detail for one component, with nesting from real usage", async ({ page }) => {
    await opened(page, `http://localhost:${ports.design}/`)
    expect(await seeDesign(page, { text: "something for a table" })).toMatch(/^# Design search: "something for a table"\n\nTable · @mantine\/core/)
    const card = await seeDesign(page, { name: "SectionCard" })
    expect(card).toMatch(/^# SectionCard\napp component, src\/components\/SectionCard\.tsx:12/)
    expect(card).toContain("title: string\ndescription?: string\naction?: ReactNode\nchildren: ReactNode\npadded?: boolean = true")
    const table = await seeDesign(page, { name: "Table" })
    expect(table).toMatch(/^Table\.Tr · \d+ uses · inside Table\.Tbody \d+, Table\.Thead \d+ · holds Table\.Td \d+, Table\.Th \d+$/m)
    const badge = await seeDesign(page, { name: "Badge" })
    expect(badge).toMatch(/^# Badge\nfrom @mantine\/core/)
    expect(badge).toContain(`size?: "xs" | "sm" | "md" | "lg" | "xl" | … = 'md'`)
    expect(badge).toContain("color?: MantineColor = theme.primaryColor · values: blue, cyan,")
  })
})

test.describe("see the design with a folder excluded in the plugin options", () => {
  let server: PreviewServer

  test.beforeAll(async () => {
    server = await served("exclude", ports.exclude)
  })

  test.afterAll(async () => {
    await new Promise((resolve) => server.httpServer.close(resolve))
  })

  test("leaves the folder's components out of every answer", async ({ page }) => {
    await opened(page, `http://localhost:${ports.exclude}/`)
    const first = await seeDesign(page)
    expect(first).toContain("Table · @mantine/core")
    for (const name of EXCLUDED) {
      expect(first).not.toContain(name)
      expect(await seeDesign(page, { text: name })).not.toContain(`${name} · app`)
      expect(await seeDesign(page, { name })).toContain("The app does not use a component with this name.")
    }
    expect(await seeDesign(page, { text: "section card" })).not.toContain("src/components")
  })
})
