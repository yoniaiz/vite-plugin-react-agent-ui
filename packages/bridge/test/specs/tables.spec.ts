import { expect, type Page, test } from "@playwright/test"
import type { RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

type Order = { id: string; amount: number; status: string }

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const stored = <T>(page: Page, key: string) => page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] ?? null, key) as Promise<T | null>

test.describe("data tables", () => {
  test.beforeEach(async ({ page }) => open(page, "tables"))

  test("a label every row repeats stays the control's name, with its row as the place", async ({ page }) => {
    const result = await run(page, `await toggle("O-103 > Select row", true)\nawait toggle("O-105 > Select row", true)`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps.map((step) => step.did)).toEqual([`checkbox "O-103 84 Pending > Orders > Select row": turned on`, `checkbox "O-105 68 Pending > Orders > Select row": turned on`])
    expect(await stored(page, "__selected")).toEqual(["O-103", "O-105"])
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContainEqual(`checkbox "Select row" off row "O-101 10 Pending" in Orders; target "O-101 10 Pending > Orders > Select row"`)
  })

  test("a grid cell is a target: fill opens its editor, types, commits with Enter and reads the cell back", async ({ page }) => {
    const result = await run(page, `await fill("O-102 > Amount", "250")\nawait expect("O-102 > Amount", "250")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`cell "O-102 47 Paid > Amount": opened the cell's editor, filled "250" and committed it; the cell reads "250"`)
    expect(result.steps[1].did).toBe(`cell "O-102 250 Paid > Amount": reads "250", as expected`)
    expect((await stored<Order[]>(page, "__orders"))?.find((row) => row.id === "O-102")?.amount).toBe(250)
  })

  test("a row on a later page is found by turning the Previous/Next pager beside \"Page x of y\", then its portaled row menu", async ({ page }) => {
    const result = await run(page, `await press("O-118 > Archive")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`menu item "Orders > more > Archive": turned 3 pages on in the table, opened the menu "more", pressed`)
    expect((await stored<Order[]>(page, "__orders"))?.find((row) => row.id === "O-118")?.status).toBe("Archived")
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.closed).toContain(`more pages of the table, behind "Next"`)
  })

  test("choose sorts a column header to the direction asked, verified by aria-sort", async ({ page }) => {
    const result = await run(page, `await choose("Amount", "descending")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`column header "Orders > Amount": pressed it 2 times; the column is now sorted descending`)
    await expect(page.getByRole("columnheader", { name: "Amount" })).toHaveAttribute("aria-sort", "descending")
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain(`column header "Amount" (sorted descending) row "Order Amount Status Actions" in Orders`)
  })

  test("a sort button inside a header with aria-sort reports and verifies the header's sort", async ({ page }) => {
    const result = await run(page, `await press("Name")\nawait choose("Name", "descending")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps.map((step) => step.did)).toEqual([
      `button "People > Name": pressed; the column is now sorted ascending`,
      `button "People > Name": pressed it 1 time; the column is now sorted descending`,
    ])
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContainEqual(expect.stringMatching(/^button "Name" \(sorted descending\)/))
  })
})
