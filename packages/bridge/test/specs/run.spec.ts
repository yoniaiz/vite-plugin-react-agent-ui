import { expect, type Page, test } from "@playwright/test"
import type { ApprovalRequest, OperateResult, RunResult } from "@agent-ui/types"
import type { Bridge } from "../../src/index"
import { call, open, operate, saved, screens } from "./helpers"

type Probe = Window & { __agent: Bridge; __asked: ApprovalRequest[] }

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })

const taskScript = `
await fill("Project name", "Atlas")
await choose("Visibility", "Internal")
await press("Priya Shah > Make admin")
await press("Tom Becker > Remove")
await press("Confirm")
await toggle("Email > Deploy failures", true)
await toggle("Email > Weekly digest", false)
await press("Save settings")
`

const turnOffEmail = `
const on = (await find("Email", { kind: "switch", closed: true })).filter((item) => item.value === true)
for (const item of on) await toggle(item.target, false)
await press("Save settings")
return on.map((item) => item.name)
`

async function approveWith(page: Page, yes: boolean) {
  await page.evaluate((yes) => {
    const probe = window as unknown as Probe
    probe.__asked = []
    probe.__agent.setApprover((request) => {
      probe.__asked.push(request)
      return yes
    })
  }, yes)
}

const asked = (page: Page) => page.evaluate(() => (window as unknown as Probe).__asked)

for (const screen of screens) {
  test.describe(screen, () => {
    test.beforeEach(async ({ page }) => {
      await open(page, screen)
    })

    test("does the benchmark task in one script and the app saves exactly that", async ({ page }) => {
      const result = await run(page, taskScript)
      expect(result.error).toBeUndefined()
      expect(result.ok).toBe(true)
      expect(result.steps).toHaveLength(8)
      expect(result.steps[4].did).toContain("dialog")
      expect(result.values["Notifications > Email > Deploy failures"]).toBe(true)
      expect(result.values["Notifications > Email > Weekly digest"]).toBe(false)
      const [settings] = await saved(page)
      expect(settings.name).toBe("Atlas")
      expect(settings.visibility).toBe("internal")
      expect(settings.members.find((member) => member.id === "priya-shah")?.role).toBe("admin")
      expect(settings.members.some((member) => member.id === "tom-becker")).toBe(false)
      expect(settings.email).toEqual({ "deploy-failures": true, "weekly-digest": false, mentions: true })
      expect(settings.slack).toEqual({ "deploy-failures": true, "new-members": false })
    })

    test("a condition over what it read: turns off whatever is on in Email, and nothing else", async ({ page }) => {
      const result = await run(page, turnOffEmail)
      expect(result.error).toBeUndefined()
      expect(result.value).toEqual(["Weekly digest", "Mentions"])
      expect(result.steps.map((step) => step.target)).toEqual([
        "Notifications > Email > Weekly digest",
        "Notifications > Email > Mentions",
        "Save settings",
      ])
      const [settings] = await saved(page)
      expect(settings.email).toEqual({ "deploy-failures": false, "weekly-digest": false, mentions: false })
      expect(settings.slack).toEqual({ "deploy-failures": true, "new-members": false })
    })
  })
}

test.describe("scripts", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "react-base-ui")
  })

  test("a loop over a list of words", async ({ page }) => {
    const result = await run(
      page,
      `for (const name of ["Deploy failures", "Weekly digest", "Mentions"]) {
  await toggle("Email > " + name, name !== "Mentions")
}
return "ok"`
    )
    expect(result.error).toBeUndefined()
    expect(result.value).toBe("ok")
    expect(result.values).toEqual({
      "Notifications > Email > Deploy failures": true,
      "Notifications > Email > Weekly digest": true,
      "Notifications > Email > Mentions": false,
    })
  })

  test("computes over read values in the page and returns only the result", async ({ page }) => {
    const result = await run(
      page,
      `const rows = await find("Actions", { kind: "button", closed: true })
const members = rows.map((item) => item.row).filter(Boolean)
const switches = await find("Notifications", { kind: "switch", closed: true })
return { members: members.length, firstMember: members[0], on: switches.filter((item) => item.value).length, of: switches.length }`
    )
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual({ members: 24, firstMember: expect.stringContaining("Ada Okafor"), on: 3, of: 5 })
    expect(result.steps).toEqual([])
    expect(result.values).toEqual({})
  })

  test("find with no words in a script lists every control, open or closed", async ({ page }) => {
    const result = await run(page, `const all = await find("", { closed: true })\nreturn all.filter((item) => item.kind === "switch").map((item) => item.target)`)
    expect(result.error).toBeUndefined()
    expect(result.value).toEqual([
      "Notifications > Email > Deploy failures",
      "Notifications > Email > Weekly digest",
      "Notifications > Email > Mentions",
      "Notifications > Slack > Deploy failures",
      "Notifications > Slack > New members",
    ])
  })

  test("see() returns the controls on screen as a list, like find", async ({ page }) => {
    const result = await run(page, `const controls = await see()\nreturn controls.find((item) => item.name === "Project name")`)
    expect(result.value).toEqual({
      target: "General > Project name",
      kind: "field",
      name: "Project name",
      value: expect.any(String),
      place: "General",
    })
  })

  test("a page call that fails throws at its line, can be caught, and steps before it stay done", async ({ page }) => {
    const failed = await run(page, `await fill("Project name", "Atlas")\n\nawait toggle("Email > Nonexistent switch", true)\nawait press("Save settings")`)
    expect(failed.ok).toBe(false)
    expect(failed.error?.line).toBe(3)
    expect(failed.error?.step).toBe(2)
    expect(failed.error?.message).toMatch(/^Line 3: toggle "Email > Nonexistent switch" failed: nothing/)
    expect(failed.error?.message).toContain("The step before it is done and stays done")
    expect(failed.steps).toHaveLength(1)
    expect(await saved(page)).toEqual([])

    const caught = await run(
      page,
      `try {\n  await press("Nothing by this name")\n} catch (error) {\n  return error.message\n}`
    )
    expect(caught.ok).toBe(true)
    expect(caught.value).toMatch(/^press "Nothing by this name" failed: nothing/)
  })

  test("a mistake in the script names the line and what was wrong", async ({ page }) => {
    const syntax = await run(page, `await fill("Project name", "Atlas")\nif (true {\n}`)
    expect(syntax.ok).toBe(false)
    expect(syntax.error?.line).toBe(2)
    expect(syntax.error?.message).toMatch(/^Line 2: SyntaxError: /)
    expect(syntax.steps).toEqual([])

    const thrown = await run(page, `const items = await find("Mentions", { closed: true })\nreturn items[5].value`)
    expect(thrown.error?.line).toBe(2)
    expect(thrown.error?.message).toMatch(/^Line 2: TypeError: /)

    const usage = await run(page, `\nawait toggle("Email > Mentions")`)
    expect(usage.error?.line).toBe(2)
    expect(usage.error?.message).toContain("toggle needs toggle(target, on)")

    const empty = await call<RunResult>(page, "run", {})
    expect(empty.error?.message).toContain('send {"script":"..."}')
  })

  test("budgets stop a runaway script and say so", async ({ page }) => {
    const spin = await run(page, `let n = 0\nwhile (true) { n++ }`)
    expect(spin.ok).toBe(false)
    expect(spin.error?.message).toContain("stopped: the script ran past its step budget")

    const calls = await run(page, `for (;;) {\n  try { await find("Mentions") } catch {}\n}`)
    expect(calls.ok).toBe(false)
    expect(calls.error?.message).toContain("more than 100 page calls")

    const after = await run(page, `return 1 + 1`)
    expect(after.value).toBe(2)
  })

  test("a long return value is cut, with a note", async ({ page }) => {
    const result = await run(page, `return "x".repeat(5000)`)
    expect(result.ok).toBe(true)
    expect(String(result.value)).toHaveLength(4000)
    expect(result.note).toContain("5002 characters")
  })

  test("nothing but the page abilities reaches the script", async ({ page }) => {
    const result = await run(
      page,
      `return [typeof window, typeof document, typeof fetch, typeof localStorage, typeof setTimeout, typeof __page, typeof press, typeof find]`
    )
    expect(result.value).toEqual(["undefined", "undefined", "undefined", "undefined", "undefined", "undefined", "function", "function"])
  })
})

test.describe("the gate from a script", () => {
  test.beforeEach(async ({ page }) => {
    await open(page, "fixture")
  })

  test("a confirm-marked press is refused without a person, then asked and run once approved, as from steps", async ({ page }) => {
    const refused = await run(page, `await press("Delete project")`)
    expect(refused.ok).toBe(false)
    expect(refused.error?.message).toContain("needs a person: Deletes the project for everyone.")
    await expect(page.getByTestId("deleted")).toHaveText("0")

    await approveWith(page, false)
    const said = await run(page, `await press("Delete project")`)
    expect(said.error?.message).toContain("the person said no")
    await expect(page.getByTestId("deleted")).toHaveText("0")

    await approveWith(page, true)
    const approved = await run(page, `await press("Delete project")\nreturn "done"`)
    expect(approved.ok).toBe(true)
    expect(approved.value).toBe("done")
    await expect(page.getByTestId("deleted")).toHaveText("1")
    const [fromScript] = await asked(page)

    await approveWith(page, true)
    const steps = await operate(page, [{ target: "Delete project", do: "press" }])
    expect(steps.ok).toBe(true)
    const [fromSteps] = await asked(page)
    expect(fromScript).toEqual({ ...fromSteps, tool: "run" })
    expect(fromSteps.tool).toBe("operate")
    expect(fromScript.confirm).toBe("Deletes the project for everyone.")
  })

  test("a stop ends a script waiting for a person", async ({ page }) => {
    await page.evaluate(() => {
      const probe = window as unknown as Probe
      probe.__agent.setApprover(() => new Promise<boolean>(() => {}))
    })
    const pending = run(page, `await press("Delete project")`)
    await page.waitForTimeout(300)
    await page.evaluate(() => (window as unknown as Probe).__agent.stop())
    const result = await pending
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain("the call was stopped")
    await expect(page.getByTestId("deleted")).toHaveText("0")
  })
})

test("subscribe reports a script's changes and undo takes back the last run call", async ({ page }) => {
  await open(page, "react-base-ui")
  await page.evaluate(() => {
    const probe = window as unknown as Probe & { __changes: unknown[] }
    probe.__changes = []
    probe.__agent.subscribe((change) => probe.__changes.push(change))
  })
  const result = await run(page, `await fill("Project name", "Atlas")\nawait toggle("Email > Mentions", false)`)
  expect(result.ok).toBe(true)
  const changes = await page.evaluate(() => (window as unknown as { __changes: { step: number; control: string; source: string }[] }).__changes)
  expect(changes.map((change) => [change.step, change.control, change.source])).toEqual([
    [1, "General > Project name", "page"],
    [2, "Notifications > Email > Mentions", "page"],
  ])
  const undone = await page.evaluate(() => (window as unknown as Probe).__agent.undo())
  expect(undone.ok).toBe(true)
  expect(undone.undone).toHaveLength(2)
  const check = await run(page, `return (await find("", { closed: true })).filter((item) => ["Project name", "Mentions"].includes(item.name)).map((item) => item.value)`)
  expect(check.value).toEqual(["Apollo", true])
})

test("the tools offered are run, see_screen and find; operate stays callable", async ({ page }) => {
  await open(page, "fixture")
  const names = await page.evaluate(() => (window as unknown as Probe).__agent.tools.map((tool) => tool.name))
  expect(names).toEqual(["run", "see_screen", "find"])
  const result = await call<OperateResult>(page, "operate", { steps: [{ target: "Password", do: "fill", value: "x" }] })
  expect(result.error).toBeUndefined()
})
