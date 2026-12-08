import { expect, type Page, test } from "@playwright/test"
import type { RunResult } from "@agent-ui/types"
import { open } from "./helpers"

function timed(page: Page, script: string) {
  return page.evaluate(async (script) => {
    const start = performance.now()
    const result = await (window as unknown as { __agent: { run(input: unknown): Promise<RunResult> } }).__agent.run({ script })
    return { result, ms: performance.now() - start }
  }, script)
}

test.describe("settling after a step", () => {
  test.beforeEach(async ({ page }) => open(page, "motion"))

  test("waits for an animation that ends, not for one that never does", async ({ page }) => {
    await timed(page, `return 1`)
    const slide = await timed(page, `await press("Slide")`)
    expect(slide.result.ok).toBe(true)
    expect(slide.ms).toBeGreaterThan(380)
    const pulse = await timed(page, `await press("Pulse")`)
    expect(pulse.result.ok).toBe(true)
    expect(pulse.ms).toBeLessThan(slide.ms)
    expect(pulse.ms).toBeLessThan(400)
  })

  test("waits while the page shows it is loading, so the next step finds what loaded", async ({ page }) => {
    const result = await timed(page, `await press("Load"); await press("Row 1")`)
    expect(result.result.error).toBeUndefined()
    await expect(page.getByTestId("picked")).toHaveText("Row 1")
  })
})
