import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import react from "@vitejs/plugin-react"
import { createServer, type ViteDevServer } from "vite"
import type { RunResult } from "@agent-ui/types"
import agentUI from "../../../src/index.ts"

type Probe = Window & { agentUI: { run(input: unknown): Promise<RunResult> } }

const FIXTURE = fileURLToPath(new URL("../../../fixtures/surfaces", import.meta.url))
const WORK = fileURLToPath(new URL("../../../test-output/surfaces-app", import.meta.url))
const PORT = 6350

const run = (page: Page, script: string) => page.evaluate((script) => (window as unknown as Probe).agentUI.run({ script }), script)

const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("agent-ui:kept") ?? "[]").map((entry: { title: string }) => entry.title))

test.describe("kept views across a change to the app's code", () => {
  let server: ViteDevServer

  test.beforeAll(async () => {
    rmSync(WORK, { recursive: true, force: true })
    cpSync(FIXTURE, WORK, { recursive: true })
    server = await createServer({
      configFile: false,
      root: WORK,
      cacheDir: `${WORK}/.vite`,
      plugins: [react(), agentUI()],
      server: { port: PORT, strictPort: true },
      logLevel: "silent",
    })
    await server.listen()
  })

  test.afterAll(async () => {
    await server.close()
    rmSync(WORK, { recursive: true, force: true })
  })

  test("a kept view survives a reload; after its building block is renamed in the code it is dropped with a notice", async ({ page }) => {
    await page.goto(`http://localhost:${PORT}/`)
    await page.getByRole("heading", { name: "Home" }).waitFor()

    const plain = await run(page, 'await render(`<p>Plain note</p>`, { title: "Plain note", surface: "notes" })')
    expect(plain.ok).toBe(true)
    await page.locator('[data-agent-surface="notes"]').getByRole("button", { name: "Keep" }).click()
    const pill = await run(page, 'await render(`<Pill label="Kept pill" tone="loud" />`, { title: "Pill view" })')
    expect(pill.ok).toBe(true)
    await page.getByRole("complementary", { name: "Assistant panel" }).getByRole("button", { name: "Keep" }).click()
    expect(await kept(page)).toEqual(["Plain note", "Pill view"])

    await page.reload()
    await expect(page.getByRole("complementary", { name: "Assistant panel" }).getByText("Kept pill")).toBeVisible()
    await expect(page.locator('[data-agent-surface="notes"]').locator("p", { hasText: "Plain note" })).toBeVisible()

    await page.goto("about:blank")
    writeFileSync(`${WORK}/src/Pill.tsx`, readFileSync(`${WORK}/src/Pill.tsx`, "utf8").replace("function Pill", "function Chip"))
    writeFileSync(`${WORK}/src/Home.tsx`, readFileSync(`${WORK}/src/Home.tsx`, "utf8").replace("import { Pill }", "import { Chip }").replaceAll("<Pill ", "<Chip "))
    await expect
      .poll(async () => (await page.request.get(`http://localhost:${PORT}/@id/__x00__virtual:agent-ui/design`)).text(), { timeout: 20_000 })
      .toMatch(/"Chip"(?![\s\S]*"Pill")/)

    await page.goto(`http://localhost:${PORT}/`)
    await page.getByRole("heading", { name: "Home" }).waitFor()
    const notice = page.getByText("The kept view “Pill view” was removed: it uses <Pill>, which the app no longer has.", { exact: true })
    await expect(notice).toBeVisible()
    await expect(page.getByRole("complementary", { name: "Assistant panel" })).toHaveCount(0)
    await expect(page.locator('[data-agent-surface="notes"]').locator("p", { hasText: "Plain note" })).toBeVisible()
    expect(await kept(page)).toEqual(["Plain note"])

    await page.getByRole("button", { name: "Dismiss this notice" }).click()
    await expect(notice).toHaveCount(0)
    await page.reload()
    await expect(page.locator('[data-agent-surface="notes"]').locator("p", { hasText: "Plain note" })).toBeVisible()
    await expect(page.getByText("was removed")).toHaveCount(0)
  })
})
