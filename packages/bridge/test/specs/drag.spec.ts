import { expect, type Page, test } from "@playwright/test"
import type { OperateResult, RunResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const stored = (page: Page, key: string) => page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] ?? null, key)

test.use({ viewport: { width: 1000, height: 900 } })

test.describe("drag and drop: dnd-kit", () => {
  test.beforeEach(async ({ page }) => open(page, "dnd-kit"))

  test("a sortable item moves to the top of its list with the keyboard its instructions describe", async ({ page }) => {
    const result = await run(page, `await drag("Fix login bug", "Priorities > top")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/keyboard/)
    expect(((await stored(page, "__priorities")) as string[])[0]).toBe("Fix login bug")
  })

  test("an item moves after another item", async ({ page }) => {
    const result = await run(page, `await drag("Update pricing page", "Plan the offsite", { position: "after" })`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__priorities")).toEqual(["Answer support tickets", "Plan the offsite", "Update pricing page", "Fix login bug", "Review hiring pipeline"])
  })

  test("a card moves to another column by keyboard, and the answer says where it is now", async ({ page }) => {
    const result = await run(page, `await drag("Write docs", "Done")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/"To do".*"Done"/)
    expect(((await stored(page, "__cards")) as Record<string, string>)["Write docs"]).toBe("Done")
  })

  test("the same moves work with the pointer when there is no keyboard sensor", async ({ page }) => {
    await page.goto("/?screen=dnd-kit&sensors=pointer")
    await page.waitForSelector("body[data-mounted]")
    const result = await run(page, `await drag("Write docs", "Done")\nawait drag("Review hiring pipeline", "Priorities > top")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/pointer/)
    expect(((await stored(page, "__cards")) as Record<string, string>)["Write docs"]).toBe("Done")
    expect(((await stored(page, "__priorities")) as string[])[0]).toBe("Review hiring pipeline")
  })

  test("a disabled card fails without moving", async ({ page }) => {
    const result = await run(page, `await drag("Pay invoices", "Done")`)
    expect(result.error?.message).toMatch(/disabled/)
    expect(await stored(page, "__cards")).toBeNull()
  })

  test("a drag is a step: it goes through operate and the gate, and a missing item lists what can be dragged", async ({ page }) => {
    const result = await call<OperateResult>(page, "operate", { steps: [{ target: "Design logo", do: "drag", value: "Doing" }] })
    expect(result.error?.message).toBeUndefined()
    expect(((await stored(page, "__cards")) as Record<string, string>)["Design logo"]).toBe("Doing")
    const marked = await run(page, `await drag("Write docs", "Released")`)
    expect(marked.error?.message).toMatch(/needs a person: Releasing needs a person/)
    expect(((await stored(page, "__cards")) as Record<string, string>)["Write docs"]).toBe("To do")
    const missing = await run(page, `await drag("Buy milk", "Done")`)
    expect(missing.error?.message).toContain(`"Write docs"`)
  })
})

test.describe("drag and drop: @hello-pangea/dnd", () => {
  test.beforeEach(async ({ page }) => open(page, "pangea"))

  test("an item is reordered within its list and moved to another list, by keyboard", async ({ page }) => {
    const result = await run(page, `await drag("Billing export", "Backlog > top")\nawait drag("Search", "Sprint")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/keyboard/)
    expect(await stored(page, "__lists")).toEqual({ Backlog: ["Billing export", "Login page"], Sprint: ["Onboarding email", "Dark mode", "Search"], Frozen: ["Old dashboard"] })
  })

  test("an item moves before an item of another list", async ({ page }) => {
    const result = await run(page, `await drag("Login page", "Dark mode", { position: "before" })`)
    expect(result.error?.message).toBeUndefined()
    expect(((await stored(page, "__lists")) as Record<string, string[]>).Sprint).toEqual(["Onboarding email", "Login page", "Dark mode"])
  })

  test("a list that refuses the drop fails with a clear message and nothing moves", async ({ page }) => {
    const result = await run(page, `await drag("Search", "Frozen")`)
    expect(result.error?.message).toMatch(/didn't move/)
    expect(result.error?.message).toContain(`"Backlog"`)
    expect(await stored(page, "__lists")).toBeNull()
  })
})

test.describe("drag and drop: HTML5 drag events", () => {
  test.beforeEach(async ({ page }) => open(page, "html5"))

  test("a react-dnd card moves to another bin with HTML5 drag events", async ({ page }) => {
    const result = await run(page, `await drag("Parcel 12", "Shipped")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/HTML5 drag events/)
    expect(((await stored(page, "__parcels")) as Record<string, string>)["Parcel 12"]).toBe("Shipped")
  })

  test("a react-dnd bin that refuses the drop fails", async ({ page }) => {
    const result = await run(page, `await drag("Parcel 40", "Returned")`)
    expect(result.error?.message).toMatch(/didn't move/)
    expect(await stored(page, "__parcels")).toBeNull()
  })

  test("a plain draggable list item moves to the top", async ({ page }) => {
    const result = await run(page, `await drag("Coffee", "Shopping list > top")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__shopping")).toEqual(["Coffee", "Milk", "Bread", "Eggs"])
  })
})
