import { expect, type Page, test } from "@playwright/test"
import type { FindResult, RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const stored = (page: Page, key: string) => page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] ?? null, key)

test.describe("what isn't rendered: virtualized lists, infinite scroll, load more, trees", () => {
  test.beforeEach(async ({ page }) => open(page, "unrendered"))

  test("a row of a virtualized list with no ARIA is reached by scrolling, and the rows are named by their text", async ({ page }) => {
    const result = await run(page, `await press("Task 1500 > Archive")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/^button "Task 1500 Ana > Tasks > Archive": scrolled the list "Tasks" \d+ screens down, pressed$/)
    expect(await stored(page, "__archived")).toEqual([1500])
  })

  test("a target that isn't in the list says how far it scrolled, and the list goes back to where it was", async ({ page }) => {
    const result = await run(page, `await press("Task 9999 > Archive")`)
    expect(result.error?.message).toContain(`Scrolled the list "Tasks" to its end`)
    expect(result.error?.message).toContain("then back.")
    expect(await page.getByTestId("tasks").evaluate((el) => el.scrollTop)).toBe(0)
  })

  test("a list that publishes aria-setsize says which rows are on the page, and the step says which row it reached", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.lists).toContainEqual(expect.stringMatching(/^rows 1-\d+ of 3,000 are on the page in "Invoices"; a step that names another reaches it$/))
    const found = await call<FindResult>(page, "find", { text: "INV-22500" })
    expect(found.lists?.length).toBeGreaterThan(0)
    const result = await run(page, `await press("INV-22500 > Pay")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`button "INV-22500 > Invoices > Pay": scrolled the list "Invoices" to row 2,500 of 3,000, pressed`)
    expect(await stored(page, "__paid")).toBe("INV-22500")
  })

  test("an infinite list loads more as it scrolls, waiting while it is busy", async ({ page }) => {
    const result = await run(page, `await press("Update #95 > Like")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/^button "Update # 95 > Updates > Like": scrolled the list "Updates" \d+ screens? down, loading more 4 times, pressed$/)
    expect(await stored(page, "__liked")).toBe(95)
  })

  test("a Load more button is pressed until the row shows, waiting while it reads Loading…, and another section's Show more is left alone", async ({ page }) => {
    const result = await run(page, `await press("Comment #35 > Flag")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`button "Comment # 35 > Comments > Flag": pressed "Load more" 3 times, pressed`)
    expect(await stored(page, "__flagged")).toBe(35)
    expect(await stored(page, "__photos")).toBeNull()
  })

  test("pressing Load more by hand waits until it is ready again", async ({ page }) => {
    const result = await run(page, `await press("Load more")\nawait press("Load more")\nawait press("Comment #30 > Flag")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__flagged")).toBe(30)
  })

  test("a tree item under closed branches is reached by its path, and branches are places", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.closed).toEqual(expect.arrayContaining([`tree item "Projects"`, `tree item "Archive"`]))
    const result = await run(page, `await press("Projects > Atlas > notes.md")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toBe(`tree item "Files > Projects > Atlas > notes.md": opened tree item "Projects" > tree item "Atlas", pressed`)
    expect(await stored(page, "__opened")).toBe("/Projects/Atlas/notes.md")
  })

  test("an open branch is named by its own row, not by its children", async ({ page }) => {
    await run(page, `await press("Projects")`)
    const found = await call<FindResult>(page, "find", { kind: "tree item" })
    expect(found.found).toContain(`tree item "Projects" (open) in Files`)
    expect(found.found).toContain(`tree item "Atlas" (closed) in Files > Projects`)
  })

  test("an option far down a virtualized listbox is reached by typing its first letters", async ({ page }) => {
    const result = await run(page, `await choose("Fruit", "Yak")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__fruit")).toBe("Yak")
  })

  test("data() reads an array the app keeps at module level", async ({ page }) => {
    const result = await run(page, `const tasks = await data("items")\nreturn tasks.length`)
    expect(result.error?.message).toBeUndefined()
    expect(result.value).toBe(2000)
  })
})
