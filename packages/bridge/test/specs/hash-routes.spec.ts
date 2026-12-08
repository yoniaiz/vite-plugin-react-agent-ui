import { expect, type Page, test } from "@playwright/test"
import type { AppMapData, RunResult } from "@agent-ui/types"
import { call } from "./helpers"

const screen = (path: string, component: string, extra: Partial<AppMapData["screens"][number]> = {}) => ({
  id: path,
  path,
  component,
  headings: [],
  texts: [],
  controls: [],
  links: [],
  from: [],
  ...extra,
})

const map: AppMapData = {
  note: "",
  routers: ["react-admin"],
  base: "#",
  unseen: { routes: 0, translated: 0, dynamic: 0 },
  screens: [
    screen("/", "Dashboard", { headings: ["Home"], controls: [{ kind: "button", label: "Open settings" }] }),
    screen("/products", "ProductList", { headings: ["Products"], controls: [{ kind: "field", label: "Search products" }] }),
    screen("/old-products", "OldProducts"),
    screen("/invoices", "InvoiceList", { headings: ["Posters Galore"] }),
    screen("/keys", "KeyList", { headings: ["Key {record.id}"], controls: [{ kind: "field", label: "resources.keys.fields.name" }] }),
  ],
}

async function openAt(page: Page, hash: string) {
  await page.goto(`/?screen=hash${hash}`)
  await page.waitForSelector("body[data-mounted]")
  await page.evaluate((map) => (window as unknown as { __agent: { setAppMap(map: AppMapData): void } }).__agent.setAppMap(map), map)
}

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

test.describe("on an app whose router keeps the path in the hash", () => {
  test("go reports the screen it reached, read from the hash", async ({ page }) => {
    await openAt(page, "")
    const result = await run(page, `return await go("/products")`)
    expect(result.ok).toBe(true)
    expect(result.value).toBe("/products")
    expect(result.steps[0].did).toBe(`went to "/products" (ProductList) through the app's router`)
    expect(new URL(page.url()).hash).toBe("#/products")
    await expect(page.getByRole("heading", { name: "Products" })).toBeVisible()
  })

  test("a redirect inside the hash is reported as where the app sent it", async ({ page }) => {
    await openAt(page, "")
    const result = await run(page, `return await go("/old-products")`)
    expect(result.ok).toBe(true)
    expect(result.steps[0].did).toBe(`went to "/old-products" through the app's router, and the app sent it on to "/products"`)
  })

  test("the current screen comes from the hash, so map hints point at the other screen", async ({ page }) => {
    await openAt(page, "#/products")
    const result = await run(page, `await press("Open settings")`)
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain(`The app map has it on another screen: / (button "Open settings"): go("/")`)
  })

  test("go takes the screen a link on the page is named after before a screen that only has the words in a longer heading", async ({ page }) => {
    await openAt(page, "")
    for (const words of ["Posters", "Catalog > Posters"]) {
      const result = await run(page, `return await go(${JSON.stringify(words)})`)
      expect(result.ok).toBe(true)
      expect(result.value).toBe("/products")
      await run(page, `return await go("/")`)
    }
  })

  test("go does not wait for map texts that cannot show: translation keys and the data parts of a heading", async ({ page }) => {
    await openAt(page, "")
    const timed = await page.evaluate(async () => {
      const start = performance.now()
      const result = await (window as unknown as { __agent: { run(input: unknown): Promise<RunResult> } }).__agent.run({ script: `return await go("/keys")` })
      return { result, ms: performance.now() - start }
    })
    expect(timed.result.value).toBe("/keys")
    expect(timed.ms).toBeLessThan(3000)
  })
})
