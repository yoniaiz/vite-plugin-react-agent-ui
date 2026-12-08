import { expect, type Page, test } from "@playwright/test"
import type { FindResult, RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const stored = (page: Page, key: string) => page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] ?? null, key)

test.describe("menus and keys: menu paths, right click, hover, key()", () => {
  test.beforeEach(async ({ page }) => open(page, "menus"))

  test("a menu path opens each level, a submenu that opens on hover included, and the item runs", async ({ page }) => {
    const result = await run(page, `await press("beta.txt > Move to > Archive")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/: opened the menu "More", then "Move to", pressed$/)
    expect(await stored(page, "__moved")).toEqual({ "beta.txt": "Archive" })
  })

  test("a path that names the row's menu button too is followed the same way", async ({ page }) => {
    const result = await run(page, `await press("alpha.txt > More > Move to > Shared")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__moved")).toEqual({ "alpha.txt": "Shared" })
  })

  test("a submenu that opens only on click is opened by clicking its item", async ({ page }) => {
    const result = await run(page, `await press("gamma.txt > Label > Urgent")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/opened the menu "More", then "Label", pressed$/)
    expect(await stored(page, "__labelled")).toBe("gamma.txt")
  })

  test("an item deep in a path that only closes the menu fails, and a missing item says what the submenu holds", async ({ page }) => {
    const nowhere = await run(page, `await press("alpha.txt > Move to > Nowhere")`)
    expect(nowhere.error?.message).toContain(`closed the menu, but nothing else on the page changed`)
    const missing = await run(page, `await press("alpha.txt > Move to > Trash")`)
    expect(missing.error?.message).toContain(`the menu "Move to" holds "Archive", "Shared", "Nowhere"`)
    expect(await page.locator("[role=menu]").count()).toBe(0)
  })

  test("a row with no menu button opens its context menu with a right click", async ({ page }) => {
    const result = await run(page, `await press("Roadmap > Duplicate")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/opened the menu of "Roadmap note" with a right click, pressed$/)
    expect(await stored(page, "__copied")).toEqual(["Roadmap"])
  })

  test("a control rendered only while the pointer is over its row is reached by pointing at the row", async ({ page }) => {
    const result = await run(page, `await press("Alan Turing > Pin")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toMatch(/moved the pointer over "Alan Turing Member", pressed$/)
    expect(await stored(page, "__pinned")).toEqual(["Alan Turing"])
  })

  test("find() points at the row that holds the text, and with closed: true lists its context menu", async ({ page }) => {
    const pin = await call<FindResult>(page, "find", { text: "Ada Lovelace" })
    expect(pin.found).toEqual([expect.stringMatching(/^button "Pin" row "Ada Lovelace Member".* \(behind the pointer over "Ada Lovelace Member"\)$/)])
    const menu = await call<FindResult>(page, "find", { text: "Groceries", closed: true })
    expect(menu.found.map((line) => line.replace(/ \(behind .*/, "").split(" ")[0])).toEqual(["menu", "menu"])
    expect(menu.found[0]).toContain(`(behind the menu a right click on "Groceries note" opens)`)
    expect(await page.locator("[role=menu]").count()).toBe(0)
  })

  test("a control shown only by a CSS :hover rule fails and says why", async ({ page }) => {
    const result = await run(page, `await press("report.pdf > Share")`)
    expect(result.error?.message).toContain(`"Share" in "report.pdf" shows only while a mouse is over it (a CSS :hover rule)`)
    expect(await stored(page, "__shared")).toBeNull()
  })

  test("key() presses a shortcut, the answer says what opened, and Escape closes it", async ({ page }) => {
    const result = await run(page, `await key("Meta+K")\nawait press("Dark mode")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0]).toMatchObject({ target: "Meta+K", did: "pressed Meta+K" })
    expect(result.steps[0].changes).toContainEqual(expect.stringContaining(`opened dialog "Commands"`))
    expect(await stored(page, "__dark")).toBe(true)
    const escaped = await run(page, `await key("Control+K")\nawait key("Escape")`)
    expect(escaped.steps[1].changes).toContainEqual(expect.stringContaining(`closed dialog "Commands"`))
    const held = await run(page, `await key("Alt+Shift+D")`)
    expect(held.error?.message).toBeUndefined()
  })

  test("key() on a control that needs a person asks for one, and a sequence stops when focus moves onto one", async ({ page }) => {
    await page.getByRole("button", { name: "Reset themes" }).focus()
    const refused = await run(page, `await key("Enter")`)
    expect(refused.error?.message).toContain("needs a person: Resets every theme.")
    await page.getByRole("textbox", { name: "Theme name" }).focus()
    const stopped = await run(page, `await key("Tab Enter")`)
    expect(stopped.error?.message).toContain(`stopped after pressing Tab, before Enter: focus is now on button "Theme > Reset themes", which needs a person; use press on it instead`)
    expect(await stored(page, "__reset")).toBeNull()
  })

  test("key() with a name that isn't a key says how to name keys", async ({ page }) => {
    const result = await run(page, `await key("Hyper+K")`)
    expect(result.error?.message).toContain(`key "Hyper+K" failed: "Hyper+K" isn't a key`)
  })

  test("see_screen lists <kbd> hints and aria-keyshortcuts as facts, and a step that finds nothing names them", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.keys).toEqual([`the keys "⌘ K" are shown in "Press ⌘ K for commands."`, `button "Switch theme" has the shortcut "Alt+Shift+D"`])
    const result = await run(page, `await press("Dark mode")`)
    expect(result.error?.message).toContain(`The page shows keyboard shortcuts: the keys "⌘ K" are shown in "Press ⌘ K for commands."`)
    const found = await call<FindResult>(page, "find", { text: "Dark mode" })
    expect(found.message).toContain(`The page shows keyboard shortcuts: the keys "⌘ K"`)
  })
})

test.describe("find scrolls lists", () => {
  test.beforeEach(async ({ page }) => open(page, "unrendered"))

  test("find() reaches a row further down a virtualized list, says how far, and puts the list back", async ({ page }) => {
    const found = await call<FindResult>(page, "find", { text: "Task 1500" })
    expect(found.found).toContainEqual(expect.stringMatching(/target "Task 1500 Ana > Tasks > Archive" \(behind the list "Tasks", \d+ screens down\)$/))
    expect(await page.getByTestId("tasks").evaluate((el) => el.scrollTop)).toBe(0)
    const items = await run(page, `return (await find("Task 1500")).map((item) => item.target)`)
    expect(items.value).toContain("Task 1500 Ana > Tasks > Archive")
  })

  test("find() that fits nothing says how far it scrolled", async ({ page }) => {
    const found = await call<FindResult>(page, "find", { text: "Task 9999" })
    expect(found.found).toEqual([])
    expect(found.message).toContain(`Scrolled the list "Tasks" to its end`)
  })
})
