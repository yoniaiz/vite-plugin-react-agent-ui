import { expect, type Page, test } from "@playwright/test"
import type { RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const stored = (page: Page, key: string) => page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] ?? null, key)

test.describe("dates, times and the rest of selects", () => {
  test.beforeEach(async ({ page }) => open(page, "dates"))

  test("a group of date spinbuttons is one date field: filled segment by segment in the field's order, read back as one value", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain(`date field "Starts on" in Dates`)
    expect(screen.controls.some((line) => line.startsWith("number field"))).toBe(false)
    const result = await run(page, `await fill("Starts on", "2027-03-15")\nawait expect("Starts on", "March 15, 2027")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps.map((step) => step.did)).toEqual([`date field "Dates > Starts on": filled "2027-03-15"; it reads "15/03/2027"`, `date field "Dates > Starts on": reads "15/03/2027", as expected`])
    expect(await stored(page, "__date")).toBe("2027-03-15")
  })

  test("a numeric date is read in the field's own order", async ({ page }) => {
    const result = await run(page, `await fill("Starts on", "03/04/2027")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__date")).toBe("2027-04-03")
  })

  test("a time field takes a 12-hour time, meridiem included", async ({ page }) => {
    const result = await run(page, `await fill("Wake up", "6:05 PM")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`time field "Dates > Wake up": filled "6:05 PM"; it reads "06:05 PM"`)
    expect(await stored(page, "__time")).toBe("18:05")
  })

  test("words that aren't a date fail before anything is typed", async ({ page }) => {
    const result = await run(page, `await fill("Starts on", "next week")`)
    expect(result.error?.message).toContain(`"next week" doesn't read as a date for date field "Starts on"`)
    expect(await stored(page, "__date")).toBeNull()
  })

  test("a button that opens a calendar is filled by walking to the month with its wordless arrows, pressing the day and OK", async ({ page }) => {
    const result = await run(page, `await fill("Delivery", "2027-03-15")\nawait expect("Delivery", "2027-03-15")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`button "Dates > Delivery": opened its calendar and picked 2027-03-15, then pressed "OK"; it reads "March 15, 2027"`)
    expect(await stored(page, "__delivery")).toBe("2027-03-15")
    await expect(page.getByRole("dialog")).toHaveCount(0)
  })

  test("native date and time inputs are fields, set in their own format", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContainEqual(expect.stringMatching(/^field "Remind at"/))
    const result = await run(page, `await fill("Due", "March 15, 2027")\nawait fill("Remind at", "2:30 PM")\nawait expect("Remind at", "14:30")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps.map((step) => step.did)).toEqual([
      `field "Dates > Due": filled "March 15, 2027"; it reads "2027-03-15"`,
      `field "Dates > Remind at": filled "2:30 PM"; it reads "14:30"`,
      `field "Dates > Remind at": reads "14:30", as expected`,
    ])
    expect([await stored(page, "__due"), await stored(page, "__remind")]).toEqual(["2027-03-15", "14:30"])
  })

  test("a combobox whose input is too small to click opens through the box around it", async ({ page }) => {
    const result = await run(page, `await choose("Tier", "Pro")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`select "Dates > Tier": chose "Pro"`)
    expect(await stored(page, "__tier")).toBe("Pro")
  })

  test("an editor that ignores clearing is replaced by select-all and paste", async ({ page }) => {
    const result = await run(page, `await fill("Snippet", "new snippet")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`field "Dates > Snippet": filled "new snippet"`)
    await expect(page.getByRole("textbox", { name: "Snippet" })).toHaveText("new snippet")
  })
})
