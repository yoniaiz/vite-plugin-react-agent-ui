import { expect, type Page, test } from "@playwright/test"
import type { OperateResult, RunResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })
const saved = (page: Page) => page.evaluate(() => (window as unknown as { __saved: Record<number, string> }).__saved)
const HOLDS = `the notice "Review rejected" closed without Undo, so it holds`
const status = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name }).locator("span").textContent()

test.describe("actions pending behind an Undo notice", () => {
  test("the fixture drops the first reject when a second comes before its notice closes", async ({ page }) => {
    await open(page, "undo")
    await page.getByRole("listitem").filter({ hasText: "Ana Lima" }).getByRole("button", { name: "Reject" }).click()
    await page.getByRole("listitem").filter({ hasText: "Ben Ito" }).getByRole("button", { name: "Reject" }).click()
    await expect(page.getByRole("alert")).toBeHidden({ timeout: 5_000 })
    expect(await saved(page)).toEqual({ 2: "rejected" })
  })

  test("two rejects in one script both save, and the steps say so", async ({ page }) => {
    await open(page, "undo")
    const result = await run(page, `await press("Ana Lima > Reject"); await press("Ben Ito > Reject"); return "done"`)
    expect(result.ok).toBe(true)
    expect(await saved(page)).toEqual({ 1: "rejected", 2: "rejected" })
    expect(result.steps.map((step) => step.did)).toEqual([
      expect.stringContaining(HOLDS),
      expect.stringContaining(HOLDS),
    ])
    await expect(page.getByRole("alert")).toBeHidden()
  })

  test("two rejects in one operate call both save", async ({ page }) => {
    await open(page, "undo")
    const result = await call<OperateResult>(page, "operate", {
      steps: [
        { target: "Ana Lima > Reject", do: "press" },
        { target: "Cleo Park > Reject", do: "press" },
      ],
    })
    expect(result.ok).toBe(true)
    expect(await saved(page)).toEqual({ 1: "rejected", 3: "rejected" })
    expect(result.steps.every((step) => step.did.includes(HOLDS))).toBe(true)
  })

  test("a notice that stays past the bound is reported pending, and Undo is never pressed", async ({ page }) => {
    await page.goto("/?screen=undo&toast=persistent")
    await page.waitForSelector("body[data-mounted]")
    const started = Date.now()
    const result = await run(page, `await press("Ana Lima > Reject"); return "done"`)
    expect(Date.now() - started).toBeLessThan(15_000)
    expect(result.ok).toBe(true)
    expect(result.steps[0].did).toContain(`pending: can still be undone, the notice "Review rejected" still offers Undo after 10 s`)
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible()
    await expect(page.getByRole("listitem").filter({ hasText: "Ana Lima" })).toContainText("rejected")
  })

  test("the notice's own Undo in the same script is pressed at once, not waited out", async ({ page }) => {
    await open(page, "undo")
    const started = Date.now()
    const result = await run(page, `await press("Ana Lima > Reject"); await press("Undo"); return "done"`)
    expect(Date.now() - started).toBeLessThan(1_500)
    expect(result.ok).toBe(true)
    expect(result.steps.map((step) => step.target)).toEqual(["Ana Lima > Reject", "Undo"])
    expect(result.steps[0].did).not.toContain("so it holds")
    expect(await status(page, "Ana Lima")).toBe("pending")
    await page.waitForTimeout(2_000)
    expect(await saved(page)).toEqual({})
  })

  test("the notice's own Undo as the next operate step is pressed at once", async ({ page }) => {
    await open(page, "undo")
    const result = await call<OperateResult>(page, "operate", {
      steps: [
        { target: "Ben Ito > Reject", do: "press" },
        { target: "Undo", do: "press" },
      ],
    })
    expect(result.ok).toBe(true)
    expect(await status(page, "Ben Ito")).toBe("pending")
    await page.waitForTimeout(2_000)
    expect(await saved(page)).toEqual({})
  })

  test("a sonner-like notice's Undo, named through its region, is pressed without waiting for the bound", async ({ page }) => {
    await page.goto("/?screen=undo&toast=persistent")
    await page.waitForSelector("body[data-mounted]")
    const started = Date.now()
    const result = await run(page, `await press("Cleo Park > Reject"); await press("Notifications > Undo"); return "done"`)
    expect(Date.now() - started).toBeLessThan(5_000)
    expect(result.ok).toBe(true)
    expect(await status(page, "Cleo Park")).toBe("pending")
    await expect(page.getByRole("button", { name: "Undo" })).toBeHidden()
  })
})
