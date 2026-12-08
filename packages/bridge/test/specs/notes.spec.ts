import { expect, type Page, test } from "@playwright/test"
import type { RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const outer = "The register lists transactions; dates are typed as MM/DD/YYYY."
const inner = "Add New opens a draft row; save it with the row's Add button."

test.beforeEach(async ({ page }) => {
  await open(page, "notes")
})

test("see_screen lists the developer notes on screen, but not inside a hidden mark", async ({ page }) => {
  const screen = await call<ScreenResult>(page, "see_screen")
  expect(screen.notes).toEqual([outer, inner])
})

test("a step returns the notes of where it landed, nearest first, once per call", async ({ page }) => {
  const result = await run(page, `await press("Add New")\nawait fill("Date", "01/15/2017")\nawait press("Add")`)
  expect(result.error).toBeUndefined()
  expect(result.notes).toEqual([inner, outer])
  await expect(page.getByTestId("rows")).toHaveText("1")
  const outside = await run(page, `await press("Help")`)
  expect(outside.notes).toBeUndefined()
})

test("a failed step returns the notes around it too", async ({ page }) => {
  const result = await run(page, `await press("Add New")\nawait fill("Payee", "Kroger")`)
  expect(result.ok).toBe(false)
  expect(result.notes).toEqual([inner, outer])
})

test("controls carry their aria-description or aria-describedby text", async ({ page }) => {
  await run(page, `await press("Add New")`)
  const screen = await call<ScreenResult>(page, "see_screen")
  expect(screen.controls).toContain('field "Date" = "01/01/2017" described "Month first, like 01/31/2017" in Register')
  expect(screen.controls).toContain('field "Amount" = "" described "Use a dot for cents" in Register')
  const items = await run(page, `return (await find("Date")).map((item) => item.description)`)
  expect(items.value).toEqual(["Month first, like 01/31/2017"])
})
