import { expect, type Page, test } from "@playwright/test"
import type { RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

test.describe("long lists and near names", () => {
  test.beforeEach(async ({ page }) => open(page, "lists"))

  test("see() lists every control on screen, also below the fold and past the screen cap", async ({ page }) => {
    const result = await run(page, `const all = await see(); return { all: all.length, boxes: all.filter((c) => c.kind === "checkbox").length }`)
    expect(result.ok).toBe(true)
    expect(result.value).toEqual({ all: 40 + 4 + 3 + 17, boxes: 17 })
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toHaveLength(40)
    expect(screen.more).toBe(24)
  })

  test("row checkboxes that repeat one name on every row take the row's name", async ({ page }) => {
    const result = await run(
      page,
      `const boxes = (await see()).filter((c) => c.kind === "checkbox" && c.row); for (const box of boxes) if (/Review (3|11) /.test(box.name)) await toggle(box.target, true); return (await see()).filter((c) => c.kind === "checkbox").slice(0, 3).map((c) => [c.name, c.nameFrom ?? null, c.row ?? null])`
    )
    expect(result.ok).toBe(true)
    expect(result.value).toEqual([
      ["Select all", null, "Review"],
      ["Review 1 by customer 1", "row", "Review 1 by customer 1"],
      ["Review 2 by customer 2", "row", "Review 2 by customer 2"],
    ])
    await expect(page.getByTestId("checked")).toHaveText("3,11")
    const all = await run(page, `await toggle("Select all", true); return "ok"`)
    expect(all.ok).toBe(true)
    await expect(page.getByTestId("checked")).toHaveText(Array.from({ length: 16 }, (_, i) => i + 1).join(","))
  })

  test("a button whose name is the only one of its kind in a list of plain rows keeps its row", async ({ page }) => {
    const result = await call<RunResult>(page, "run", {
      script: `await press("Margaret Lopez > Star")\nreturn (await find("Margaret Lopez")).map((c) => [c.name, c.row])`,
    })
    expect(result.error?.message).toBeUndefined()
    expect(result.value).toEqual([["Unstar", "Margaret Lopez margaret@example.com"]])
    const again = await call<RunResult>(page, "run", { script: `await press("Margaret Lopez > Unstar")` })
    expect(again.error?.message).toBeUndefined()
  })

  test("a name that differs only by case is not ambiguous when one control matches the case exactly", async ({ page }) => {
    const result = await run(page, `await fill("Rule > Payee", "Publix"); await expect("Rule > Payee", "Publix"); await press("Rule > payee"); return "ok"`)
    expect(result.ok).toBe(true)
    const loose = await run(page, `await expect("Rule > PAYEE", "Publix"); return "ok"`)
    expect(loose.ok).toBe(false)
    expect(loose.error?.message).toContain("fits 2 controls")
  })

  test("a number field compares as numbers", async ({ page }) => {
    const result = await run(page, `await fill("Price", "49.90"); await expect("Price", "49.90"); return "ok"`)
    expect(result.ok).toBe(true)
    expect(result.steps.map((step) => step.did)).toEqual([`number field "Rule > Price": filled "49.90"`, `number field "Rule > Price": reads "49.9", as expected`])
    const wrong = await run(page, `await expect("Price", "49.91"); return "ok"`)
    expect(wrong.ok).toBe(false)
  })
})
