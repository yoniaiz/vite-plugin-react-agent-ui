import { expect, test } from "@playwright/test"
import type { RunResult, ScreenResult } from "@agent-ui/types"
import { call, open, operate } from "./helpers"

test.describe("a control with no name from the page takes one from the app component that rendered it", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "props")
  })

  test("the props name it, marked as from component props, and a step reaches it by that name", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain('field "payee" (name from component props) = ""')
    expect(screen.controls).toContain('field "Memo" (name from component props) = ""')

    const found = await call<RunResult>(page, "run", {
      script: `return (await find("payee")).map((item) => ({ target: item.target, name: item.name, nameFrom: item.nameFrom }))`,
    })
    expect(found.value).toEqual([{ target: "payee", name: "payee", nameFrom: "component props" }])

    const filled = await operate(page, [
      { target: "payee", do: "fill", value: "Kroger" },
      { target: "Memo", do: "fill", value: "weekly" },
    ])
    expect(filled.ok).toBe(true)
    await expect(page.getByTestId("payee")).toHaveValue("Kroger")
    await expect(page.getByTestId("memo")).toHaveValue("weekly")
  })

  test("a component around several fields names none of them", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls.join("\n")).not.toContain('"Amounts"')
    expect(screen.controls.filter((line) => line.startsWith('field ""') || line.includes('target "field'))).toHaveLength(2)
  })

  test("it is the last fallback: the page's own name and visible text come first", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain('field "Search notes" (name from placeholder) = ""')
    expect(screen.controls).toContain('field "Reference" = ""')
    expect(screen.controls.join("\n")).not.toMatch(/"Notes"|"Code"/)
  })
})
