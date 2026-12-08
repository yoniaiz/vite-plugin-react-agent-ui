import { expect, type Page, test } from "@playwright/test"
import type { ApprovalRequest, FindResult, OperateResult, ScreenResult } from "@agent-ui/types"
import type { Bridge } from "../../src/index"
import { call, open, operate, saved } from "./helpers"

type Probe = Window & {
  __agent: Bridge
  __asked: ApprovalRequest[]
  __aborted: string[]
  __answer?: (yes: boolean) => void
}

async function approveWith(page: Page, mode: "yes" | "no" | "later" | "never") {
  await page.evaluate((mode) => {
    const probe = window as unknown as Probe
    probe.__asked = []
    probe.__aborted = []
    probe.__agent.setApprover((request, { signal }) => {
      probe.__asked.push(request)
      signal.addEventListener("abort", () => probe.__aborted.push((signal.reason as DOMException)?.name ?? "abort"))
      if (mode === "yes") return true
      if (mode === "no") return false
      return new Promise<boolean>((resolve) => {
        if (mode === "later") probe.__answer = resolve
      })
    })
  }, mode)
}

const asked = (page: Page) => page.evaluate(() => (window as unknown as Probe).__asked)
const aborted = (page: Page) => page.evaluate(() => (window as unknown as Probe).__aborted)
const fieldValue = (page: Page) => page.getByRole("textbox", { name: "Project name" }).inputValue()

test.describe("approval hook", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "react-base-ui")
  })

  test("allowed: every step is asked first, with what it does, and then runs", async ({ page }) => {
    await approveWith(page, "yes")
    const result = await operate(page, [
      { target: "Project name", do: "fill", value: "Atlas" },
      { target: "Project name", do: "expect", value: "Atlas" },
    ])
    expect(result.ok).toBe(true)
    expect(await fieldValue(page)).toBe("Atlas")
    expect(await asked(page)).toEqual([
      {
        tool: "operate",
        source: "page",
        step: 1,
        do: "fill",
        target: "Project name",
        value: "Atlas",
        control: 'field "General > Project name"',
      },
    ])
  })

  test("refused: the step fails and nothing changes", async ({ page }) => {
    const before = await fieldValue(page)
    await approveWith(page, "no")
    const result = await operate(page, [{ target: "Project name", do: "fill", value: "Atlas" }])
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain("the person said no")
    expect(await fieldValue(page)).toBe(before)
  })

  test("asked and answered: the step waits for the answer, then runs", async ({ page }) => {
    await approveWith(page, "later")
    const pending = operate(page, [{ target: "Project name", do: "fill", value: "Atlas" }])
    await expect.poll(() => asked(page).then((list) => list.length)).toBe(1)
    expect(await fieldValue(page)).not.toBe("Atlas")
    await page.evaluate(() => (window as unknown as Probe).__answer?.(true))
    const result = await pending
    expect(result.ok).toBe(true)
    expect(await fieldValue(page)).toBe("Atlas")
    expect(await aborted(page)).toEqual([])
  })

  test("stopped by the caller: stop() ends the wait and aborts the prompt's signal", async ({ page }) => {
    await approveWith(page, "never")
    const pending = operate(page, [{ target: "Project name", do: "fill", value: "Atlas" }])
    await expect.poll(() => asked(page).then((list) => list.length)).toBe(1)
    await page.evaluate(() => (window as unknown as Probe).__agent.stop())
    const result = await pending
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain("the call was stopped")
    expect(await aborted(page)).toEqual(["AbortError"])
    expect(await fieldValue(page)).not.toBe("Atlas")
  })

  test("stopped by the caller's own signal", async ({ page }) => {
    await approveWith(page, "never")
    const result = await page.evaluate(async () => {
      const probe = window as unknown as Probe
      const controller = new AbortController()
      const pending = probe.__agent.operate(
        { steps: [{ target: "Project name", do: "fill", value: "Atlas" }] },
        { signal: controller.signal }
      )
      setTimeout(() => controller.abort(), 200)
      return pending
    })
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain("the call was stopped")
    expect(await aborted(page)).toHaveLength(1)
  })
})

test("timed out: the step fails after the timeout and the prompt's signal aborts", async ({ page }) => {
  await page.goto("/?screen=react-base-ui&timeout=400")
  await page.waitForSelector("body[data-mounted]")
  await approveWith(page, "never")
  const started = Date.now()
  const result = await operate(page, [{ target: "Project name", do: "fill", value: "Atlas" }])
  expect(Date.now() - started).toBeGreaterThanOrEqual(400)
  expect(result.ok).toBe(false)
  expect(result.error?.message).toContain("no answer from the person within 0.4 s")
  expect(await aborted(page)).toEqual(["TimeoutError"])
})

test("the benchmark task runs with an approver that says yes to everything", async ({ page }) => {
  await open(page, "react-base-ui")
  await approveWith(page, "yes")
  const { task } = await import("./helpers")
  const result = await operate(page, task)
  expect(result.ok).toBe(true)
  expect((await asked(page)).map((request) => request.target)).toEqual(task.map((step) => step.target))
  expect(await saved(page)).toHaveLength(1)
})

test.describe("marks", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "fixture")
  })

  test("confirm: refused without a hook, then runs once approved, with the sentence passed to the hook", async ({ page }) => {
    const refused = await operate(page, [{ target: "Delete project", do: "press" }])
    expect(refused.ok).toBe(false)
    expect(refused.error?.message).toContain("needs a person: Deletes the project for everyone.")
    await expect(page.getByTestId("deleted")).toHaveText("0")

    await approveWith(page, "yes")
    const approved = await operate(page, [{ target: "Delete project", do: "press" }])
    expect(approved.ok).toBe(true)
    await expect(page.getByTestId("deleted")).toHaveText("1")
    const [request] = await asked(page)
    expect(request.confirm).toBe("Deletes the project for everyone.")
    expect(request.control).toBe('button "Danger zone > Delete project"')
  })

  test("confirm: see_screen and find say which controls need a person", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain(
      'button "Delete project" in Danger zone (needs a person: "Deletes the project for everyone.")'
    )
    const found = await call<FindResult>(page, "find", { text: "Delete project" })
    expect(found.found[0]).toContain("needs a person")
  })

  test("confirm: a closed place inside the mark stays closed while searching", async ({ page }) => {
    const advanced = page.getByRole("button", { name: "Advanced" })
    const result = await operate(page, [{ target: "Transfer ownership", do: "toggle", value: true }])
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain('nothing on the page is called "Transfer ownership"')
    await expect(advanced).toHaveAttribute("aria-expanded", "false")
    const found = await call<FindResult>(page, "find", { text: "Transfer ownership", closed: true })
    expect(found.found).toEqual([])
    await expect(advanced).toHaveAttribute("aria-expanded", "false")
  })

  test("secret: a marked field is filled but its value is never returned, nor secret text on a row", async ({ page }) => {
    const key = "sk-test-5551234"
    const result = await operate(page, [{ target: "API key", do: "fill", value: key }])
    expect(result.ok).toBe(true)
    expect(result.values).toEqual({ "API key": "[redacted]" })
    await expect(page.getByTestId("api-key")).toHaveText(key)
    const screen = await call<ScreenResult>(page, "see_screen")
    const found = await call<FindResult>(page, "find", { text: "key" })
    const checked = await operate(page, [{ target: "API key", do: "expect", value: key }])
    expect(checked.ok).toBe(false)
    const rotate = await operate(page, [{ target: "Deploy key > Rotate", do: "press" }])
    expect(rotate.ok).toBe(true)
    const returned = JSON.stringify([result, screen, found, checked, rotate])
    expect(returned).not.toContain(key)
    expect(returned).not.toContain("dk-live-9876")
    expect(screen.controls).toContain('field "API key" = "[redacted]"')
  })

  test("hidden: a marked region is absent from every answer", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    const found = await call<FindResult>(page, "find", { text: "Internal notes", closed: true })
    const purge = await call<FindResult>(page, "find", { kind: "button", closed: true })
    const fill = await operate(page, [{ target: "Internal notes", do: "fill", value: "x" }])
    const press = await operate(page, [{ target: "Purge cache", do: "press" }])
    const near = await operate(page, [{ target: "Open", do: "press" }])
    const returned = JSON.stringify([screen, found, purge, near])
    for (const text of ["Internal notes", "Purge cache", "hidden-region-text"]) expect(returned).not.toContain(text)
    for (const result of [fill, press] as OperateResult[]) {
      expect(result.ok).toBe(false)
      expect(result.error?.message).toContain("nothing on the page is called")
      expect(JSON.stringify(result)).not.toContain("hidden-region-text")
    }
  })
})
