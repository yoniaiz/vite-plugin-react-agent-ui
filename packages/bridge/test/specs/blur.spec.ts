import { expect, type Page, test } from "@playwright/test"
import type { RunResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

test.describe("fields that change their value on blur", () => {
  test.beforeEach(async ({ page }) => open(page, "blur"))

  test("a fill the field puts back on blur fails before the save runs", async ({ page }) => {
    const result = await run(page, `await fill("Date", "2017-01-15"); await press("Add"); return "saved"`)
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain(`filling "Date" didn't hold: when the field lost focus it went back to "01/01/2017"`)
    await expect(page.getByTestId("saved")).toHaveText("")
  })

  test("a fill the field keeps or reformats on blur passes and reports the value it kept", async ({ page }) => {
    const result = await run(page, `await fill("Date", "01/15/2017"); await fill("Amount", "5"); await press("Add"); return "saved"`)
    expect(result.ok).toBe(true)
    expect(result.values).toEqual({ Date: "01/15/2017", Amount: "5.00" })
    await expect(page.getByTestId("saved")).toHaveText("01/15/2017 5.00")
  })
})
