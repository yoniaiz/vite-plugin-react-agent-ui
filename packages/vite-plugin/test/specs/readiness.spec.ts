import { readdirSync, readFileSync, rmSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import react from "@vitejs/plugin-react"
import { build, createLogger, createServer, type InlineConfig, type ViteDevServer } from "vite"
import agentUI from "../../src/index.ts"
import type { ReadinessReport } from "../../src/readiness-types.ts"

const here = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(here, "../../fixtures/readiness")
const OUT = path.resolve(here, "../../test-output/readiness")
const MODULE = "/@id/__x00__virtual:agent-ui/readiness"
const ports = { on: 6144, off: 6145 }
const GROUP = /^\[agent-ui\] agent readiness on /

const config = (readiness: boolean): InlineConfig => ({
  configFile: false,
  root: ROOT,
  // Servers with different roots that share one optimizer cache replace each other's deps mid-load.
  cacheDir: path.resolve(here, "../../node_modules/.vite-test/readiness"),
  logLevel: "silent",
  plugins: [react(), agentUI({ readiness })],
})

const report = (page: Page) =>
  page.evaluate(async (url) => {
    const module = (await import(url)) as { default: { report(): Promise<ReadinessReport> } | null }
    return module.default ? module.default.report() : null
  }, MODULE)

function groups(page: Page) {
  const seen: string[] = []
  page.on("console", (message) => {
    if (GROUP.test(message.text())) seen.push(message.text())
  })
  return seen
}

test.describe("agent readiness in dev", () => {
  let server: ViteDevServer

  test.beforeAll(async () => {
    server = await createServer({ ...config(true), server: { port: ports.on, strictPort: true } })
    await server.listen()
  })

  test.afterAll(async () => {
    await server.close()
  })

  test("lists each gap on the screen with where it is in the source and the exact fix", async ({ page }) => {
    await page.goto(`http://localhost:${ports.on}/`)
    await page.getByRole("heading", { name: "Orders" }).waitFor()
    const orders = await report(page)
    expect(orders!.screen).toBe("/")
    expect(orders!.entries).toEqual([
      {
        kind: "unlabelled-field",
        element: '<input name="discount_code">',
        near: "Orders",
        at: "Orders (src/orders.tsx:4:1)",
        fix: 'add aria-label="Discount code", or a <label htmlFor> that points at the field',
      },
      {
        kind: "no-name",
        element: '<button type="button">',
        near: "Orders",
        at: "src/orders.tsx:14:7",
        fix: 'add aria-label="Delete" (on the component that renders it, if a library draws the element)',
      },
    ])

    await page.getByRole("link", { name: "Reviews" }).click()
    await page.getByRole("heading", { name: "Reviews" }).waitFor()
    const reviews = await report(page)
    expect(reviews!.entries).toEqual([
      {
        kind: "hover-only",
        element: '<button type="button" class="reply">',
        near: "Reviews",
        at: "Reviews (src/reviews.tsx:3:1)",
        fix: "hide it with opacity: 0 (or show it on :focus-within too) instead of display: none or visibility: hidden, so keyboard users and agents can reach it",
      },
      {
        kind: "hidden-icon",
        element: '<span class="stars">',
        near: "Sunset",
        at: "Reviews (src/reviews.tsx:3:1)",
        fix: 'add role="img" and aria-label="…" that says what the icons mean (they are Star ×3) to the element that holds them, or text beside them',
        count: 3,
      },
      {
        kind: "signature",
        element: '<canvas class="signature-canvas">',
        near: "Reviews",
        at: "Reviews (src/reviews.tsx:3:1)",
        fix: "none needed: an agent's step on it fails and asks the person to sign; to change what it says, add data-agent-confirm with your words",
      },
    ])
  })

  test("prints one collapsed group per screen in the console, not again on return", async ({ page }) => {
    const seen = groups(page)
    await page.goto(`http://localhost:${ports.on}/`)
    await expect.poll(() => seen.length, { timeout: 10_000 }).toBe(1)
    await page.getByRole("link", { name: "Reviews" }).click()
    await expect.poll(() => seen.length, { timeout: 10_000 }).toBe(2)
    await page.getByRole("link", { name: "Orders" }).click()
    await page.waitForTimeout(2500)
    await page.getByRole("button", { name: "New order" }).click()
    await expect.poll(() => seen.length, { timeout: 10_000 }).toBe(3)
    await page.waitForTimeout(2500)
    expect(seen).toEqual([
      "[agent-ui] agent readiness on /: 2 gaps that agents and screen-reader users can't get past",
      "[agent-ui] agent readiness on /reviews: 3 gaps that agents and screen-reader users can't get past",
      '[agent-ui] agent readiness on / > dialog "New order": 1 gap that agents and screen-reader users can\'t get past',
    ])
  })
})

test.describe("agent readiness in a build", () => {
  test("ends vite build with a short summary, and puts nothing of the checker in the output", async () => {
    const lines: string[] = []
    const logger = createLogger("info")
    logger.info = (message) => void lines.push(message)
    rmSync(OUT, { recursive: true, force: true })
    await build({ ...config(true), logLevel: "info", customLogger: logger, build: { outDir: OUT, emptyOutDir: true } })
    const summary = lines.find((line) => line.includes("[agent-ui] agent readiness"))
    expect(summary).toContain("that agents and screen-reader users can't get past")
    expect(summary).toContain("turn this off with agentUI({ readiness: false })")
    const output = readdirSync(path.join(OUT, "assets"))
      .map((file) => readFileSync(path.join(OUT, "assets", file), "utf8"))
      .join("\n")
    for (const text of ["agent readiness", "hidden-icon", "unlabelled-field", "hover-only"]) expect(output).not.toContain(text)
  })

  test("readiness: false prints no summary", async () => {
    const lines: string[] = []
    const logger = createLogger("info")
    logger.info = (message) => void lines.push(message)
    await build({ ...config(false), logLevel: "info", customLogger: logger, build: { outDir: `${OUT}-off`, emptyOutDir: true } })
    expect(lines.some((line) => line.includes("agent readiness"))).toBe(false)
  })
})

test.describe("agent readiness off", () => {
  let server: ViteDevServer

  test.beforeAll(async () => {
    server = await createServer({ ...config(false), server: { port: ports.off, strictPort: true } })
    await server.listen()
  })

  test.afterAll(async () => {
    await server.close()
  })

  test("readiness: false prints nothing in the console and has no report", async ({ page }) => {
    const seen = groups(page)
    await page.goto(`http://localhost:${ports.off}/`)
    await page.getByRole("heading", { name: "Orders" }).waitFor()
    await page.waitForTimeout(2500)
    expect(seen).toEqual([])
    expect(await report(page)).toBeNull()
  })
})
