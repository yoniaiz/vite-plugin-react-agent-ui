import { expect, type Page, test } from "@playwright/test"
import type { RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const stored = (page: Page, key: string) => page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] ?? null, key)

test.describe("sliders, radio groups and native selects", () => {
  test.use({ viewport: { width: 800, height: 1400 } })
  test.beforeEach(async ({ page }) => open(page, "inputs"))

  test("a Radix slider is set with its keys and reads its number back", async ({ page }) => {
    const result = await run(page, `await fill("Volume", "70")`)
    expect(result.error?.message).toBeUndefined()
    expect(result.steps[0].did).toContain("70")
    expect(await stored(page, "__volume")).toBe(70)
  })

  test("a number given as text with a unit sets the slider, and its value text is read back", async ({ page }) => {
    const result = await run(page, `await fill("Retention", "90 days")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__retention")).toBe(90)
  })

  test("both thumbs of a range slider are set from one step", async ({ page }) => {
    const result = await run(page, `await fill("Price", "20 to 80")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__price")).toEqual([20, 80])
  })

  test("each thumb of a range slider is set by its own name, the higher one first when they would cross", async ({ page }) => {
    const result = await run(page, `await fill("Price", "95 to 100")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__price")).toEqual([95, 100])
    const again = await run(page, `await fill("Minimum price", "40")\nawait fill("Maximum price", "60")`)
    expect(again.error?.message).toBeUndefined()
    expect(await stored(page, "__price")).toEqual([40, 60])
  })

  test("a value off the slider's steps fails and says where it landed", async ({ page }) => {
    const result = await run(page, `await fill("Minimum price", "22")`)
    expect(result.error?.message).toMatch(/steps of 5/)
    expect(result.error?.message).toMatch(/\b(20|25)\b/)
  })

  test("a value outside the slider's range fails before moving it", async ({ page }) => {
    const result = await run(page, `await fill("Volume", "150")`)
    expect(result.error?.message).toMatch(/0 to 100/)
    expect(await stored(page, "__volume")).toBeNull()
  })

  test("a Base UI slider is set", async ({ page }) => {
    const result = await run(page, `await fill("Contrast", "65")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__contrast")).toBe(65)
  })

  test("an MUI slider with steps of 10 is set, and an off-step value says so", async ({ page }) => {
    const result = await run(page, `await fill("Brightness", "40")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__brightness")).toBe(40)
    const off = await run(page, `await fill("Brightness", "45")`)
    expect(off.error?.message).toMatch(/steps of 10/)
  })

  test("a Mantine slider is set", async ({ page }) => {
    const result = await run(page, `await fill("Opacity", "35")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__opacity")).toBe(35)
  })

  test("a native range input is set, and an off-step value says where it landed", async ({ page }) => {
    const result = await run(page, `await fill("Zoom", 150)`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__zoom")).toBe(150)
    const off = await run(page, `await fill("Zoom", "155")`)
    expect(off.error?.message).toMatch(/steps of 10/)
  })

  test("a radio group is chosen by its name and the option's label, on Radix, MUI, Base UI and native radios", async ({ page }) => {
    const result = await run(page, `await choose("Plan", "Team")\nawait choose("Size", "Large")\nawait choose("Theme", "Dark")\nawait choose("Delivery", "Express")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__plan")).toBe("team")
    expect(await stored(page, "__size")).toBe("l")
    expect(await stored(page, "__theme")).toBe("dark")
    expect(await stored(page, "__delivery")).toBe("Express")
  })

  test("a radio is also pressed or turned on by its label, and a missing option lists the group's options", async ({ page }) => {
    const result = await run(page, `await toggle("Enterprise", true)\nawait press("Small")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__plan")).toBe("enterprise")
    expect(await stored(page, "__size")).toBe("s")
    const missing = await run(page, `await choose("Plan", "Gold")`)
    expect(missing.error?.message).toContain(`"Free"`)
    expect(missing.error?.message).toContain(`"Enterprise"`)
  })

  test("a native select and a native multiple select are chosen, and an option is taken off the multiple one", async ({ page }) => {
    const result = await run(page, `await choose("Country", "Japan")\nawait choose("Toppings", "Olives")\nawait choose("Toppings", "Basil")\nawait toggle("Toppings > Cheese", false)\nawait expect("Toppings", "Olives, Basil")`)
    expect(result.error?.message).toBeUndefined()
    expect(await stored(page, "__country")).toBe("jp")
    expect(await stored(page, "__toppings")).toEqual(["olives", "basil"])
  })

  test("a signature pad needs a person: see_screen says so and a step on it fails with why", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(JSON.stringify(screen)).toMatch(/signature pad[^\]]*needs a person/)
    const result = await run(page, `await fill("Sign here", "Ada Lovelace")`)
    expect(result.error?.message).toMatch(/needs a person/)
    expect(result.error?.message).toMatch(/sign/i)
  })
})
