import { expect, type Page, test } from "@playwright/test"
import type { AgentChange, PreviewResult, UndoResult } from "@agent-ui/types"
import type { Bridge } from "../../src/index"
import { open, operate } from "./helpers"

type Probe = Window & { __agent: Bridge; __changes: AgentChange[] }

const listen = (page: Page) =>
  page.evaluate(() => {
    const probe = window as unknown as Probe
    probe.__changes = []
    probe.__agent.subscribe((change) => probe.__changes.push(change))
  })
const changes = (page: Page) => page.evaluate(() => (window as unknown as Probe).__changes)
const undo = (page: Page) => page.evaluate(() => (window as unknown as Probe).__agent.undo()) as Promise<UndoResult>
const preview = (page: Page, steps: unknown[]) =>
  page.evaluate((steps) => (window as unknown as Probe).__agent.preview({ steps }), steps) as Promise<PreviewResult>

const edits = [
  { target: "Project name", do: "fill", value: "Atlas" },
  { target: "Visibility", do: "choose", value: "Internal" },
  { target: "Email > Deploy failures", do: "toggle", value: true },
] as const

test.beforeEach(async ({ page }) => {
  await open(page, "react-base-ui")
})

test("subscribe reports every change the agent makes, with before and after", async ({ page }) => {
  await listen(page)
  const result = await operate(page, [...edits, { target: "General", do: "press" }])
  expect(result.ok).toBe(true)
  const seen = await changes(page)
  expect(seen.map(({ do: action, control, before, after, source, call, step }) => ({ action, control, before, after, source, call, step }))).toEqual([
    { action: "fill", control: "General > Project name", before: "Apollo", after: "Atlas", source: "page", call: 1, step: 1 },
    { action: "choose", control: "General > Visibility", before: "Private", after: "Internal", source: "page", call: 1, step: 2 },
    {
      action: "toggle",
      control: "Notifications > Email > Deploy failures",
      before: false,
      after: true,
      source: "page",
      call: 1,
      step: 3,
    },
    { action: "press", control: "General", before: null, after: null, source: "page", call: 1, step: 4 },
  ])
})

test("undo takes back the last call's text, choice and toggle changes where the controls still exist", async ({ page }) => {
  const result = await operate(page, [...edits, { target: "Save settings", do: "press" }])
  expect(result.ok).toBe(true)
  await listen(page)
  const undone = await undo(page)
  expect(undone.undone).toEqual([
    '"Notifications > Email > Deploy failures": on → off',
    '"General > Visibility": "Internal" → "Private"',
    '"General > Project name": "Atlas" → "Apollo"',
  ])
  expect(undone.skipped).toEqual(['pressing "Save settings" can\'t be taken back'])
  expect((await changes(page)).every((change) => change.source === "undo")).toBe(true)
  const check = await operate(page, [
    { target: "Project name", do: "expect", value: "Apollo" },
    { target: "Visibility", do: "expect", value: "Private" },
    { target: "Email > Deploy failures", do: "expect", value: false },
  ])
  expect(check.ok).toBe(true)
  expect(await undo(page)).toEqual({ ok: true, undone: [], skipped: [] })
})

test("undo skips a control that is no longer on the page", async ({ page }) => {
  const removed = await operate(page, [{ target: "Project name", do: "fill", value: "Atlas" }])
  expect(removed.ok).toBe(true)
  await page.getByRole("textbox", { name: "Project name" }).evaluate((input) => input.closest("[role=group], label, div")?.remove())
  const undone = await undo(page)
  expect(undone.ok).toBe(false)
  expect(undone.skipped[0]).toContain("is no longer on the page")
})

test("preview says which controls steps would touch and their values now, without acting", async ({ page }) => {
  const result = await preview(page, [...edits, { target: "Tom Becker > Remove", do: "press" }, { target: "Confirm", do: "press" }])
  expect(result.steps.map(({ step, control, value, behind, message }) => ({ step, control, value, behind, message }))).toEqual([
    { step: 1, control: 'field "General > Project name"', value: "Apollo", behind: undefined, message: undefined },
    { step: 2, control: 'select "General > Visibility"', value: "Private", behind: undefined, message: undefined },
    {
      step: 3,
      control: 'switch "Notifications > Email > Deploy failures"',
      value: false,
      behind: 'tab "Notifications" > section "Email"',
      message: undefined,
    },
    {
      step: 4,
      control: 'menu item "Members > Actions for Tom Becker > Remove"',
      value: null,
      behind: 'tab "Members"',
      message: undefined,
    },
    { step: 5, control: undefined, value: undefined, behind: undefined, message: "not on the page now; an earlier step may make it appear" },
  ])
  expect(result.ok).toBe(false)
  await expect(page.getByRole("tab", { name: "General" })).toHaveAttribute("aria-selected", "true")
  await expect(page.getByRole("menu")).toHaveCount(0)
  const unchanged = await operate(page, [
    { target: "Project name", do: "expect", value: "Apollo" },
    { target: "Visibility", do: "expect", value: "Private" },
  ])
  expect(unchanged.ok).toBe(true)
})
