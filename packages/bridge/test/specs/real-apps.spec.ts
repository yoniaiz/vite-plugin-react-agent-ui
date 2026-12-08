import { expect, type Page, test } from "@playwright/test"
import type { FindResult, RunResult, ScreenResult } from "@agent-ui/types"
import { call, open, operate } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const stored = <T>(page: Page, key: string) =>
  page.evaluate((key) => ((window as unknown as Record<string, unknown[]>)[key] ?? []) as unknown[], key) as Promise<T[]>

const suggestion = (message = "") => message.match(/like "([^"]+)"/)?.[1]

test.describe("unnamed controls get a name from around them, marked as inferred", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "names")
  })

  test("a table cell is named by its column header, and rows tell the cells apart", async ({ page }) => {
    const result = await run(
      page,
      `return (await find("Quantity")).map((item) => ({ target: item.target, name: item.name, nameFrom: item.nameFrom }))`
    )
    expect(result.value).toEqual([
      { target: "Apples > Quantity", name: "Quantity", nameFrom: "column header" },
      { target: "Pears > Quantity", name: "Quantity", nameFrom: "column header" },
    ])
    const filled = await operate(page, [{ target: "Pears > Quantity", do: "fill", value: "3" }])
    expect(filled.ok).toBe(true)
    await expect(page.getByTestId("Pears-quantity")).toHaveValue("3")
    await expect(page.getByTestId("Apples-quantity")).toHaveValue("")
  })

  test("a grid cell is named by its column header", async ({ page }) => {
    const filled = await operate(page, [{ target: "Owner", do: "fill", value: "Ada" }])
    expect(filled.ok).toBe(true)
    await expect(page.getByTestId("owner")).toHaveValue("Ada")
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain('field "Due" (name from column header) = ""')
  })

  test("then the placeholder, then the text just before it", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain('field "Search invoices" (name from placeholder) = ""')
    expect(screen.controls).toContain('field "Nickname" (name from preceding text) = ""')
    const filled = await operate(page, [{ target: "Nickname", do: "fill", value: "Bo" }])
    expect(filled.ok).toBe(true)
    await expect(page.getByTestId("nickname")).toHaveValue("Bo")
  })

  test("with nothing around them, unnamed controls get an ordinal", async ({ page }) => {
    const result = await run(
      page,
      `await fill("field 2", "two")\nreturn (await find("", { kind: "field" })).filter((item) => !item.name).map((item) => item.target)`
    )
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual(["field 1", "field 2"])
    await expect(page.getByTestId("bare-2")).toHaveValue("two")
    await expect(page.getByTestId("bare-1")).toHaveValue("")
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain('field "" = ""; target "field 1"')
  })

  test("an exact name wins over a longer name that holds it", async ({ page }) => {
    const pressed = await operate(page, [{ target: "Archive", do: "press" }])
    expect(pressed.ok).toBe(true)
    await expect(page.getByTestId("archived")).toHaveText("Archive")
  })

  test("a step function takes a find result as its target", async ({ page }) => {
    const result = await run(
      page,
      `const [quantity] = (await find("Pears")).filter((item) => item.name === "Quantity")\nawait fill(quantity, "7")`
    )
    expect(result.error).toBeUndefined()
    await expect(page.getByTestId("Pears-quantity")).toHaveValue("7")
  })
})

test.describe("an Actual-like grid and rule editor", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "grid")
  })

  test("adds a transaction: cells that are inputs only once pressed, autocompletes that need a pick", async ({ page }) => {
    const result = await run(
      page,
      [
        `await press("Add New")`,
        `await fill("Date", "01/15/2017")`,
        `await fill("Payee", "Kroger")`,
        `await fill("Category", "Food")`,
        `await fill("Notes", "proof-operate")`,
        `await fill("Payment", "12.34")`,
        `await press("Add")`,
      ].join("\n")
    )
    expect(result.error).toBeUndefined()
    expect(result.ok).toBe(true)
    expect(await stored(page, "__added")).toEqual([
      { date: "01/15/2017", payee: "Kroger", notes: "proof-operate", category: "Food", payment: "12.34" },
    ])
    expect(result.steps[2].did).toContain('pressed the cell under the column "Payee" to edit it')
    expect(result.steps[2].did).toContain('picked the option "Kroger"')
    expect(result.steps[3].did).toContain('picked the option "Food"')
  })

  test("the step that saves a row says the row appeared, with its text and controls, even when the grid reuses its rows", async ({ page }) => {
    const result = await run(
      page,
      [`await press("Add New")`, `await fill("Date", "01/15/2017")`, `await fill("Payee", "Kroger")`, `await fill("Payment", "12.34")`, `await press("Add")`].join("\n")
    )
    expect(result.error).toBeUndefined()
    const saved = result.steps[4]
    expect(saved.target).toBe("Add")
    expect(saved.changes).toEqual([`row "01/15/2017 Kroger 12.34" appeared, with button "01/15/2017 Kroger 12.34 > Bank of America > Details"`])

    const second = await run(page, [`await press("Add New")`, `await fill("Payee", "Publix")`, `await press("Add")`].join("\n"))
    expect(second.steps[2].changes).toEqual([`row "01/01/2017 Publix" appeared, with button "01/01/2017 Publix > Bank of America > Details"`])
  })

  test("a cell named with its kind opens like the bare name, and reads its text once it closed", async ({ page }) => {
    const result = await run(
      page,
      [
        `await press("Add New")`,
        `await fill("Date field", "01/15/2017")`,
        `await fill("Payee field", "Kroger")`,
        `await fill("Category field", "Food")`,
        `await fill("Notes field", "proof-operate")`,
        `await expect("Notes", "proof-operate")`,
        `await fill("Payment field", "12.34")`,
        `await expect("Date field", "01/15/2017")`,
        `await expect("Payee", "Kroger")`,
        `await press("Add")`,
      ].join("\n")
    )
    expect(result.error).toBeUndefined()
    expect(await stored(page, "__added")).toEqual([
      { date: "01/15/2017", payee: "Kroger", notes: "proof-operate", category: "Food", payment: "12.34" },
    ])
    expect(result.steps[2].did).toContain('pressed the cell under the column "Payee" to edit it')
    expect(result.steps[5].did).toContain('reads "proof-operate"')
    expect(result.steps[7].did).toContain('the cell under the column "Date" reads "01/15/2017"')
    expect(result.steps[8].did).toContain('the cell under the column "Payee" reads "Kroger"')
  })

  test("a cell named with its kind is checked while its editor, a select named like the column, is still open", async ({ page }) => {
    const result = await run(
      page,
      [
        `await press("Add New")`,
        `await fill("Date field", "01/15/2017")`,
        `await fill("Payee field", "Kroger")`,
        `await fill("Category field", "Food")`,
        `await fill("Payment field", "12.34")`,
        `await fill("Notes field", "proof-operate")`,
        `await expect("Date field", "01/15/2017")`,
        `await expect("Payment field", "12.34")`,
        `await expect("Notes field", "proof-operate")`,
      ].join("\n")
    )
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[5].did).toContain('select "Bank of America > Notes": pressed the cell under the column "Notes" to edit it')
    expect(result.steps[8].did).toBe('select "Bank of America > Notes": reads "proof-operate", as expected')
  })

  test("a failed step says what is on screen around it: what appeared in the call, or the row being edited", async ({ page }) => {
    const appeared = await run(page, `await press("Add New")\nawait fill("Amount", "12.34")`)
    expect(appeared.error?.message).toContain(
      'On screen now, appeared in this call: field "Bank of America > Date field" = "01/01/2017", button "Bank of America > Cancel", button "Bank of America > Add".'
    )
    const around = await run(page, `await fill("Payee", "Kroger")\nawait fill("Amount", "12.34")`)
    expect(around.error?.message).toContain('On screen now, around it: button "Bank of America > Cancel", button "Bank of America > Add"; its text reads "01/01/2017 Kroger".')
  })

  test("an autocomplete fails when no option matches, or several do, and lists the closest", async ({ page }) => {
    const none = await run(page, `await press("Add New")\nawait fill("Payee", "Krogr")`)
    expect(none.ok).toBe(false)
    expect(none.error?.message).toContain('in "Payee" there is no option "Krogr". Its options, closest first: "Kroger", "Kroger Express", "Publix", "Whole Foods"')
    expect(none.error?.message).not.toContain('field "Bank of America > Payee field" = "Krogr"')
    const several = await run(page, `await fill("Payee", "Kro")`)
    expect(several.ok).toBe(false)
    expect(several.error?.message).toContain('in "Payee" "Kro" fits 2 options: "Kroger", "Kroger Express"')
    expect(await stored(page, "__added")).toEqual([])
  })

  test("creates the rule: kind words reach only the unnamed field, hints resolve, exact names win", async ({ page }) => {
    const opened = await operate(page, [{ target: "Add new rule", do: "press" }])
    expect(opened.ok).toBe(true)
    const result = await run(
      page,
      [
        `await press("Modal dialog > is")`,
        `await press("one of")`,
        `await fill("Modal dialog > Payee", "Publix")`,
        `await fill("Modal dialog > field", "Food")`,
        `return await find("", { kind: "field" })`,
      ].join("\n")
    )
    expect(result.error).toBeUndefined()
    const fields = result.value as { target: string; name: string; nameFrom?: string; value: string }[]
    expect(fields.map((item) => [item.target, item.name, item.nameFrom, item.value])).toEqual([
      ["Modal dialog > Payee", "Payee", undefined, "Publix"],
      ["Modal dialog > category field", "category", "preceding text", "Food"],
    ])
    expect(result.steps[3].did).toContain('picked the option "Food"')
    const saved = await operate(page, [{ target: "Save", do: "press" }])
    expect(saved.ok).toBe(true)
    expect(await stored(page, "__rules")).toEqual([{ field: "payee", op: "one of", payee: "Publix", category: "Food" }])
  })

  test("a hint for two controls with the same name and place resolves to one of them", async ({ page }) => {
    await operate(page, [{ target: "Add new rule", do: "press" }])
    const failed = await operate(page, [{ target: "Modal dialog > Delete entry", do: "press" }])
    expect(failed.ok).toBe(false)
    expect(failed.error?.message).toContain('fits 2 controls: button "Modal dialog > Delete entry 1", button "Modal dialog > Delete entry 2"')
    const hint = suggestion(failed.error?.message)
    expect(hint).toBe("Modal dialog > Delete entry 1")
    const pressed = await operate(page, [{ target: hint!, do: "press" }])
    expect(pressed.error).toBeUndefined()
    await expect(page.getByTestId("entries")).toHaveText("action")
  })

  test("exact over partial in a menu", async ({ page }) => {
    await operate(page, [{ target: "Add new rule", do: "press" }])
    const result = await run(page, `await press("Modal dialog > payee")\nawait press("payee")\nreturn (await find("payee", { kind: "button" })).map((item) => item.name)`)
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual(["payee"])
  })
})

test.describe("a paginated table", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "pages")
  })

  test("a row on a later page is found by turning pages, then edited through its row menu", async ({ page }) => {
    const result = await run(page, `await press("TASK-1055 > Edit")\nawait choose("Status", "In Progress")\nawait press("Save")`)
    expect(result.error).toBeUndefined()
    expect(result.steps[0].did).toContain("turned 5 pages on in the table")
    expect(result.steps[0].did).toContain('opened the menu "Open menu"')
    expect(await stored(page, "__edited")).toEqual([{ id: "TASK-1055", title: "Task number 55", status: "In Progress" }])
    await expect(page.getByTestId("page")).toHaveText("Page 6 of 10")
  })

  test("a row on no page fails after looking through every page and goes back to the first", async ({ page }) => {
    const result = await operate(page, [{ target: "TASK-9999 > Edit", do: "press" }])
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain("Looked through 9 more pages of the table")
    await expect(page.getByTestId("page")).toHaveText("Page 1 of 10")
  })

  test("find with closed looks through the pages, and the screen lists them as closed", async ({ page }) => {
    const found = await call<FindResult>(page, "find", { text: "TASK-1077", closed: true })
    expect(found.found).toEqual([expect.stringContaining("(behind page 7 on in the table)")])
    await expect(page.getByTestId("page")).toHaveText("Page 1 of 10")
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.closed).toContain('more pages of the table, behind "Go to next page"')
  })
})
