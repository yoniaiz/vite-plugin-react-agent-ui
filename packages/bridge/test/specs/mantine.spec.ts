import { expect, type Page, test } from "@playwright/test"
import type { RunResult, ScreenResult, UndoResult } from "@agent-ui/types"
import { call, open } from "./helpers"

type State = { language: string; typedLanguage: string; level: string; options: string[]; searchOptions: string[] }

function run(page: Page, script: string) {
  return call<RunResult>(page, "run", { script })
}

async function state(page: Page): Promise<State> {
  return JSON.parse((await page.getByTestId("state").textContent()) ?? "{}")
}

function openLists(page: Page) {
  return page.evaluate(() => [...document.querySelectorAll("[role=listbox]")].filter((list) => list.checkVisibility()).length)
}

test.describe("stock Mantine selects and pagination", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "mantine")
  })

  test("choose works on a non-searchable Select and on a searchable one", async ({ page }) => {
    const result = await run(page, 'await choose("Language", "Deutsch")\nawait choose("Typed language", "Español")\nawait choose("Log level", "Verbose")')
    expect(result.error).toBeUndefined()
    expect(await state(page)).toMatchObject({ language: "Deutsch", typedLanguage: "Español", level: "Verbose" })
    expect(await openLists(page)).toBe(0)
  })

  test("choosing the option already chosen keeps it", async ({ page }) => {
    const result = await run(page, 'await choose("Language", "English")')
    expect(result.error).toBeUndefined()
    expect(await state(page)).toMatchObject({ language: "English" })
  })

  test("choose adds to a MultiSelect, searchable or not, and toggle off removes", async ({ page }) => {
    const result = await run(
      page,
      [
        'await choose("Delivery options", "Leave at door")',
        'await choose("Searchable options", "Call on arrival")',
        'await choose("Searchable options", "Signature required")',
        'await toggle("Delivery options > Ring the bell", false)',
        'await toggle("Searchable options > Call on arrival", false)',
      ].join("\n")
    )
    expect(result.error).toBeUndefined()
    expect(await state(page)).toMatchObject({ options: ["Leave at door"], searchOptions: ["Signature required"] })
    expect(await openLists(page)).toBe(0)
  })

  test("undo takes back what choose added to a MultiSelect and what toggle changed on an option", async ({ page }) => {
    const result = await run(
      page,
      [
        'await choose("Delivery options", "Leave at door")',
        'await toggle("Delivery options > Ring the bell", false)',
        'await choose("Searchable options", "Call on arrival")',
        'await toggle("Searchable options > Signature required", true)',
      ].join("\n")
    )
    expect(result.error).toBeUndefined()
    expect(await state(page)).toMatchObject({ options: ["Leave at door"], searchOptions: ["Call on arrival", "Signature required"] })
    const undone = await page.evaluate(() => (window as unknown as { __agent: { undo(): Promise<UndoResult> } }).__agent.undo())
    expect(undone.skipped).toEqual([])
    expect(undone.undone).toHaveLength(4)
    expect(await state(page)).toMatchObject({ options: ["Ring the bell"], searchOptions: [] })
    expect(await openLists(page)).toBe(0)
  })

  test("see_screen lists each select's options and a MultiSelect's chosen values, without moving focus", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    const lines = screen.controls.join("\n")
    expect(lines).toContain('select "Language" = "English" options "English", "Deutsch", "Français", "Español", "עברית"')
    expect(lines).toContain('select "Delivery options" = "Ring the bell" options "Leave at door", "Ring the bell"')
    expect(lines).toMatch(/select "Time zone" = "Zone 1" options "Zone 1", "Zone 2", .* and \d+ more/)
    expect(await openLists(page)).toBe(0)
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
  })

  test("a native select's options come from the DOM, and a miss lists them", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls.join("\n")).toContain('select "Region" = "North" options "North", "South"')
    const result = await run(page, 'await choose("Region", "East")')
    expect(result.error?.message).toContain('Its options, closest first: "North", "South"')
  })

  test("a failed fill on a combobox puts the text back", async ({ page }) => {
    const result = await run(page, 'await fill("Typed language", "E")')
    expect(result.error?.message).toContain('"E" fits 2 options')
    await expect(page.getByRole("combobox", { name: "Typed language", exact: true })).toHaveValue("English")
    expect(await openLists(page)).toBe(0)
  })

  test("a fill on a searchable Select that matches no option fails and keeps the value, while an Autocomplete takes free text", async ({ page }) => {
    const result = await run(page, 'await fill("Typed language", "Klingon")')
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain('there is no option "Klingon"')
    expect(result.error?.message).toContain("Its options, closest first:")
    await expect(page.getByRole("combobox", { name: "Typed language", exact: true })).toHaveValue("English")
    expect(await state(page)).toMatchObject({ typedLanguage: "English" })
    const free = await run(page, 'await fill("City", "Lisbon")')
    expect(free.error).toBeUndefined()
    await expect(page.getByRole("textbox", { name: "City", exact: true }).or(page.getByRole("combobox", { name: "City", exact: true }))).toHaveValue("Lisbon")
    expect(await openLists(page)).toBe(0)
  })

  test("find lists the options too", async ({ page }) => {
    const found = await call<{ found: string[] }>(page, "find", { text: "Language" })
    expect(found.found[0]).toContain('options "English", "Deutsch", "Français", "Español", "עברית"')
  })

  test("the user's transcript: probing and a wrong name leave English and list עברית", async ({ page }) => {
    for (const target of ["Language", "Typed language"]) {
      for (const option of ["__list_options__", "Hebrew"]) {
        const result = await run(page, `await choose(${JSON.stringify(target)}, ${JSON.stringify(option)})`)
        expect(result.error?.message).toContain(`there is no option "${option}"`)
        expect(result.error?.message).toContain('Its options, closest first:')
        expect(result.error?.message).toContain('"עברית"')
        await expect(page.getByRole("combobox", { name: target, exact: true })).toHaveValue("English")
        expect(await openLists(page)).toBe(0)
      }
    }
    expect(await state(page)).toMatchObject({ language: "English", typedLanguage: "English" })
    const result = await run(page, 'await choose("Typed language", "עברית")')
    expect(result.error).toBeUndefined()
    expect(await state(page)).toMatchObject({ typedLanguage: "עברית" })
  })

  test("a virtualized list is scrolled to the option", async ({ page }) => {
    const result = await run(page, 'await choose("Time zone", "Zone 250")')
    expect(result.error).toBeUndefined()
    await expect(page.getByTestId("zone")).toHaveText("Zone 250")
  })

  test("the unnamed Pagination ends are named and turn pages", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    const lines = screen.controls.join("\n")
    expect(lines).toContain('button "previous page" (name from pager) (disabled)')
    expect(lines).toContain('button "next page" (name from pager)')
    expect(screen.closed).toContain('more pages of the table, behind "next page"')
    const result = await run(page, 'await press("1013 > Delete order")')
    expect(result.error).toBeUndefined()
    expect(result.steps[0].did).toContain("turned 2 pages on in the table")
    expect(await page.getByTestId("orders").textContent()).not.toContain("1013")
  })

  test("a confirm item in a menu runs after an approval given by clicking outside the menu, which closes it", async ({ page }) => {
    await page.evaluate(() => {
      const probe = window as unknown as { __agent: { setApprover(approve: () => Promise<boolean>): void }; __asked: number }
      probe.__asked = 0
      probe.__agent.setApprover(async () => {
        probe.__asked += 1
        await new Promise((done) => setTimeout(done, 50))
        document.querySelector<HTMLElement>("[data-testid=state]")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }))
        document.querySelector<HTMLElement>("[data-testid=state]")!.click()
        await new Promise((done) => setTimeout(done, 300))
        return true
      })
    })
    const opened = await run(page, 'await press("Actions for Beta")')
    expect(opened.error).toBeUndefined()
    await page.evaluate(() => ((window as unknown as { __asked: number }).__asked = 0))
    const result = await run(page, 'await press("Actions for Beta > Archive project")')
    expect(result.error).toBeUndefined()
    expect(result.steps[0].did).toContain(`it needed a person and was approved: "This archives the project"`)
    await expect(page.getByTestId("projects")).toHaveText("Alpha")
    expect(await page.evaluate(() => (window as unknown as { __asked: number }).__asked)).toBe(1)
  })

  test("Confirm with no dialog open presses only a control named just Confirm, not one that holds the word", async ({ page }) => {
    await page.evaluate(() => {
      const probe = window as unknown as { __agent: { setApprover(approve: () => Promise<boolean>): void } }
      probe.__agent.setApprover(async () => true)
      document.body.insertAdjacentHTML("beforeend", '<a href="#confirm-help">How we confirm an archive</a>')
    })
    const result = await run(page, 'await press("Actions for Beta > Archive project")\nawait press("Confirm")')
    expect(result.steps[0].did).toContain("it needed a person and was approved")
    expect(result.error?.message).toContain("no dialog is open")
    expect(await page.evaluate(() => location.hash)).toBe("")
    await expect(page.getByTestId("projects")).toHaveText("Alpha")

    await page.evaluate(() => {
      const button = document.createElement("button")
      button.textContent = "Confirm"
      button.addEventListener("click", () => (button.dataset.pressed = "yes"))
      document.body.append(button)
    })
    const lone = await run(page, 'await press("Confirm")')
    expect(lone.error).toBeUndefined()
    await expect(page.getByRole("button", { name: "Confirm", exact: true })).toHaveAttribute("data-pressed", "yes")
    expect(await page.evaluate(() => location.hash)).toBe("")
  })
})
