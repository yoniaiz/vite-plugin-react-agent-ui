import { expect, type Page, test } from "@playwright/test"
import type { RunResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

test.describe("answers that never mislead", () => {
  test.beforeEach(async ({ page }) => open(page, "truth"))

  test("a menu item that closes its menu and changes nothing fails; one that runs passes", async ({ page }) => {
    const broken = await run(page, `await press("Actions")\nawait press("Broken")`)
    expect(broken.ok).toBe(false)
    expect(broken.error?.message).toContain(`pressing "Broken" closed the menu, but nothing else on the page changed`)
    const rename = await run(page, `await press("Actions")\nawait press("Rename")`)
    expect(rename.ok).toBe(true)
    await expect(page.getByText("File: renamed.txt")).toBeVisible()
  })

  test("a tree branch opens through its content row, and one that stays closed fails", async ({ page }) => {
    const opened = await run(page, `await press("Reports")`)
    expect(opened.ok).toBe(true)
    expect(opened.steps[0].did).toContain("it is now open")
    const locked = await run(page, `await press("Locked")`)
    expect(locked.ok).toBe(false)
    expect(locked.error?.message).toContain(`pressing "Locked" changed nothing: it is still closed`)
  })

  test("a sortable column header wins over a checkbox whose row holds its word, and reports the sort", async ({ page }) => {
    const sorted = await run(page, `await press("Total")\nawait press("Total")`)
    expect(sorted.ok).toBe(true)
    expect(sorted.steps.map((step) => step.did)).toEqual([
      `column header "Total": pressed; the column is now sorted ascending`,
      `column header "Total": pressed; the column is now sorted descending`,
    ])
    await expect(page.getByRole("checkbox", { name: "Select all" })).not.toBeChecked()
    const notes = await run(page, `await press("Notes")`)
    expect(notes.ok).toBe(false)
    expect(notes.error?.message).toContain(`pressing column header "Notes" changed nothing: it is still not sorted`)
  })

  test("a press that validation blocks fails with the field's error", async ({ page }) => {
    const blocked = await run(page, `await fill("Code", "abc")\nawait press("Continue")`)
    expect(blocked.ok).toBe(false)
    expect(blocked.error?.message).toContain(`pressing "Continue" didn't go on: the page stayed as it was, with an invalid field: "Code" says "Use four capital letters"`)
    const passed = await run(page, `await fill("Code", "SAVE")\nawait press("Continue")`)
    expect(passed.ok).toBe(true)
    await expect(page.getByText("Voucher applied")).toBeVisible()
  })

  test("a change the page undoes a moment later is reported as not held", async ({ page }) => {
    const result = await run(page, `await toggle("Express", true)\nawait expect("Express", true)`)
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain(`"Delivery > Express" went back to off after step 1 set it to on`)
    expect(result.values).toEqual({ "Delivery > Express": false })
  })

  test("a field the next press clears is not reported as undone", async ({ page }) => {
    const result = await run(page, `await fill("Item", "Milk")\nawait press("Add")`)
    expect(result.ok).toBe(true)
    await expect(page.getByTestId("items")).toHaveText("Milk")
  })

  test("a checkbox the app re-renders as a new element is read again before deciding", async ({ page }) => {
    const result = await run(page, `await toggle("Gift wrap", true)`)
    expect(result.ok).toBe(true)
    expect(result.steps[0].did).toContain("turned on")
    expect(result.values).toEqual({ "Remount > Gift wrap": true })
  })

  test("a combobox waits for options that are loading, picks the match, and says when none came", async ({ page }) => {
    const picked = await run(page, `await fill("Owner", "Ada Byron")`)
    expect(picked.ok).toBe(true)
    expect(picked.steps[0].did).toContain(`picked the option "Ada Byron"`)
    await expect(page.getByTestId("owner")).toHaveText("Ada Byron")
    const none = await run(page, `await fill("Owner", "Zed")`)
    expect(none.ok).toBe(true)
    expect(none.steps[0].did).toContain(`its suggestions offered no option for it, so none was picked`)
    await expect(page.getByTestId("owner")).toHaveText("Ada Byron")
  })

  test("a press names the control whose own name holds the words, not another control in the same row", async ({ page }) => {
    const result = await run(page, `await press("Parcel 7 Berlin > Hold")`)
    expect(result.ok).toBe(true)
    expect(result.steps[0].did).toMatch(/^checkbox "Parcel 7 Berlin > Hold"/)
    await expect(page.getByTestId("shipped")).toHaveText("")
  })
})
