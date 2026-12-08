import { expect, type Page, test } from "@playwright/test"
import type { RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })
const added = (page: Page) => page.evaluate(() => (window as unknown as { __added: string[] }).__added)
const NEEDS = /needs a person: choosing a file opens the system's file picker, which a page can't do for you/

test.describe("file upload", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "upload")
  })

  test("see_screen lists each file picker as needing a person", async ({ page }) => {
    const text = JSON.stringify(await call<ScreenResult>(page, "see_screen"))
    expect(text).toMatch(/file picker \\"Drag files here, or click to choose files\\"[^\]]*needs a person/)
    expect(text).toMatch(/file picker \\"Contract\\"[^\]]*needs a person/)
  })

  for (const script of [
    `await fill("Drag files here, or click to choose files", "report.csv")`,
    `await press("Drag files here, or click to choose files")`,
    `await fill("Contract", "report.csv")`,
    `await press("Choose file")`,
    `await press("Browse")`,
    `await press("Pick a photo")`,
  ]) {
    test(`${script} fails with why a person has to choose the file`, async ({ page }) => {
      const result = await run(page, script)
      expect(result.ok).toBe(false)
      expect(result.error?.message).toMatch(NEEDS)
      expect(await added(page)).toEqual([])
    })
  }

  test("a file picker is not a readiness gap, even with no label", async ({ page }) => {
    expect(await page.evaluate(() => (window as unknown as { __unnamed: () => string[] }).__unnamed())).toEqual([])
  })

  test("the rest of the screen still works", async ({ page }) => {
    const result = await run(page, `await press("old-contract.pdf > Remove")`)
    expect(result.ok).toBe(true)
    await expect(page.getByText("old-contract.pdf")).toBeHidden()
  })
})
