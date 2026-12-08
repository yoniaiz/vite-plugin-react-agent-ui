import { expect, test } from "@playwright/test"
import type { ScreenResult } from "@agent-ui/types"
import { call, open, operate } from "./helpers"

test.beforeEach(async ({ page }) => {
  await open(page, "fixture")
})

test("finds a button by the text on its row", async ({ page }) => {
  const result = await operate(page, [{ target: "Invoice 1043", do: "press" }])
  expect(result.ok).toBe(true)
  await expect(page.getByTestId("opened")).toHaveText("Invoice 1043")
})

test("refuses a name several rows share and lists each row", async ({ page }) => {
  const result = await operate(page, [{ target: "Open", do: "press" }])
  expect(result.ok).toBe(false)
  expect(result.error?.message).toContain('fits 2 controls: button "Open", button "Open"')
  expect(result.error?.message).toContain('Put the place first, like "Invoice 1042 > Open"')
  await expect(page.getByTestId("opened")).toHaveText("")
})

test("fails a step whose change did not take", async ({ page }) => {
  const result = await operate(page, [{ target: "Locked setting", do: "toggle", value: true }])
  expect(result.ok).toBe(false)
  expect(result.error?.message).toContain("didn't take")
})

test("password, card and one-time-code fields read as redacted", async ({ page }) => {
  const secrets = { password: "hunter2-x", card: "4242424242424242", code: "918273" }
  const result = await operate(page, [
    { target: "Password", do: "fill", value: secrets.password },
    { target: "Card number", do: "fill", value: secrets.card },
    { target: "Sign-in code", do: "fill", value: secrets.code },
  ])
  expect(result.ok).toBe(true)
  expect(Object.values(result.values)).toEqual(["[redacted]", "[redacted]", "[redacted]"])
  const screen = await call<ScreenResult>(page, "see_screen")
  const found = await call(page, "find", { text: "code" })
  const checked = await operate(page, [{ target: "Password", do: "expect", value: secrets.password }])
  expect(checked.ok).toBe(false)
  expect(checked.error?.message).toContain("is secret")
  const returned = JSON.stringify([result, screen, found, checked])
  for (const value of Object.values(secrets)) expect(returned).not.toContain(value)
  expect(screen.controls.join("\n")).toContain('field "Password" = "[redacted]"')
  await expect(page.getByTestId("secrets")).toHaveText(JSON.stringify(secrets))
})

test("sees the screen capped at 40 with a count of the rest", async ({ page }) => {
  const screen = await call<ScreenResult>(page, "see_screen")
  expect(screen.controls).toHaveLength(40)
  expect(screen.more).toBe(15)
  expect(screen.controls).toContain('checkbox "Tag 1" off in Tags')
})
