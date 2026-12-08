import { expect, test } from "@playwright/test"
import type { FindResult, ScreenResult } from "@agent-ui/types"
import { call, open, operate, saved, screens, task } from "./helpers"

for (const screen of screens) {
  test.describe(screen, () => {
    test.beforeEach(async ({ page }) => {
      await open(page, screen)
    })

    test("does the benchmark task in one call and the app saves exactly that", async ({ page }) => {
      const result = await operate(page, task)
      expect(result.error).toBeUndefined()
      expect(result.ok).toBe(true)
      expect(result.steps).toHaveLength(task.length)
      expect(result.values).toMatchObject({
        "General > Project name": "Atlas",
        "General > Visibility": "Internal",
        "Notifications > Email > Deploy failures": true,
        "Notifications > Email > Weekly digest": false,
      })
      const [settings, ...more] = await saved(page)
      expect(more).toHaveLength(0)
      expect(settings.name).toBe("Atlas")
      expect(settings.visibility).toBe("internal")
      expect(settings.members).toHaveLength(23)
      expect(settings.members.find((member) => member.id === "tom-becker")).toBeUndefined()
      const admins = settings.members.filter((member) => member.role === "admin").map((member) => member.id)
      expect(admins.sort()).toEqual(["ada-okafor", "priya-shah"])
      expect(settings.email).toEqual({ "deploy-failures": true, "weekly-digest": false, mentions: true })
      expect(settings.slack).toEqual({ "deploy-failures": true, "new-members": false })
    })

    test("finds a field by its label and types into it", async ({ page }) => {
      const result = await operate(page, [
        { target: "Project name", do: "fill", value: "Orbit" },
        { target: "Project name", do: "expect", value: "Orbit" },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(true)
      expect((await saved(page))[0].name).toBe("Orbit")
    })

    test("finds a control by its kind and chooses an option", async ({ page }) => {
      const result = await operate(page, [
        { target: "select", do: "choose", value: "Public" },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(true)
      expect(result.values["General > Visibility"]).toBe("Public")
      expect((await saved(page))[0].visibility).toBe("public")
    })

    test("finds a switch by its section path behind a closed tab and a closed section", async ({ page }) => {
      const result = await operate(page, [
        { target: "Slack > New members", do: "toggle", value: true },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(true)
      expect(result.steps[0].did).toContain('opened tab "Notifications" > section "Slack"')
      expect((await saved(page))[0].slack).toEqual({ "deploy-failures": true, "new-members": true })
    })

    test("finds a menu item by its row, opening the tab and the row's menu", async ({ page }) => {
      const result = await operate(page, [
        { target: "Priya Shah > Make admin", do: "press" },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(true)
      expect(result.steps[0].did).toContain('opened tab "Members"')
      expect(result.steps[0].did).toContain('opened the menu "Actions for Priya Shah"')
      expect(result.steps[0].changes).toContain('row "Priya Shah Member" now reads "Priya Shah Admin"')
      const priya = (await saved(page))[0].members.find((member) => member.id === "priya-shah")
      expect(priya?.role).toBe("admin")
    })

    test("presses a button of the open dialog", async ({ page }) => {
      const result = await operate(page, [
        { target: "Tom Becker > Remove", do: "press" },
        { target: "Remove", do: "press" },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(true)
      expect(result.steps[0].changes?.join(" ")).toContain('opened dialog "Remove Tom Becker?" with Cancel, Remove')
      expect(result.steps[1].did).toContain('"Remove Tom Becker? > Remove"')
      expect(result.steps[1].changes?.join(" ")).toContain('row "Tom Becker Member" is gone')
      expect((await saved(page))[0].members).toHaveLength(23)
    })

    test("takes Confirm in a dialog as its one button that is not a way out", async ({ page }) => {
      const result = await operate(page, [
        { target: "Tom Becker > Remove", do: "press" },
        { target: "Confirm", do: "press" },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(true)
      expect(result.steps[1].did).toContain('button "Remove Tom Becker? > Remove"')
      expect((await saved(page))[0].members).toHaveLength(23)
    })

    test("chooses a value on a row through the row's menu", async ({ page }) => {
      const result = await operate(page, [
        { target: "Priya Shah > Role", do: "choose", value: "Admin" },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(true)
      expect(result.steps[0].did).toContain('pressed "Make admin" to choose "Admin"')
      const priya = (await saved(page))[0].members.find((member) => member.id === "priya-shah")
      expect(priya?.role).toBe("admin")
    })

    test("says what a row's menu holds when the item is not there", async ({ page }) => {
      const result = await operate(page, [{ target: "Ada Okafor > Archive", do: "press" }])
      expect(result.ok).toBe(false)
      expect(result.error?.message).toContain('the menu "Actions for Ada Okafor" in Members holds "Make member", "Remove"')
    })

    test("a place can name nested places together", async ({ page }) => {
      const result = await operate(page, [
        { target: "Email notifications > Weekly digest", do: "toggle", value: false },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(true)
      expect((await saved(page))[0].email["weekly-digest"]).toBe(false)
    })

    test("refuses a name that is in two places and lists both", async ({ page }) => {
      const result = await operate(page, [{ target: "Deploy failures", do: "toggle", value: true }])
      expect(result.ok).toBe(false)
      expect(result.error?.message).toContain("more than one place")
      expect(result.error?.message).toContain('"Notifications > Email > Deploy failures"')
      expect(result.error?.message).toContain('"Notifications > Slack > Deploy failures"')
      expect(result.error?.message).toContain('Put the place first, like "Email > Deploy failures"')
    })

    test("refuses an ambiguous name on screen and lists the candidates", async ({ page }) => {
      await operate(page, [{ target: "Members", do: "press" }])
      const result = await operate(page, [{ target: "Actions", do: "press" }])
      expect(result.ok).toBe(false)
      expect(result.error?.message).toContain("fits 24 controls")
      expect(result.error?.message).toContain('button "Members > Actions for Ada Okafor"')
      expect(result.error?.message).toContain("and 14 more")
      expect(result.error?.message).toContain('Put the place first, like "Ada Okafor Admin > Actions"')
    })

    test("expect checks without changing and the call stops at the first failure", async ({ page }) => {
      const result = await operate(page, [
        { target: "Visibility", do: "expect", value: "Private" },
        { target: "Visibility", do: "expect", value: "Public" },
        { target: "Project name", do: "fill", value: "Never" },
        { target: "Save settings", do: "press" },
      ])
      expect(result.ok).toBe(false)
      expect(result.steps).toHaveLength(1)
      expect(result.error?.step).toBe(2)
      expect(result.error?.message).toContain('reads "Private", not "Public"')
      expect(result.error?.message).toContain("Step 1 is done and stays done. Fix step 2 and resend it with the 2 steps after it.")
      expect(await saved(page)).toHaveLength(0)
      const after = await operate(page, [{ target: "Project name", do: "expect", value: "Apollo" }])
      expect(after.ok).toBe(true)
    })

    test("says what the closed places hold when a name is nowhere", async ({ page }) => {
      const result = await operate(page, [{ target: "Billing > Auto renew", do: "toggle", value: true }])
      expect(result.ok).toBe(false)
      expect(result.error?.message).toContain('nothing on the page is called "Billing > Auto renew"')
      expect(result.error?.message).toContain("Closed places hold")
      expect(result.error?.message).toContain('tab "Members"')
      expect(result.error?.message).toContain('"Deploy failures"')
      const back = await call<ScreenResult>(page, "see_screen")
      expect(back.controls.join("\n")).toContain('tab "General" (selected)')
    })

    test("sees the screen with each control's kind, name, state, row and place", async ({ page }) => {
      await operate(page, [{ target: "Members", do: "press" }])
      const screen = await call<ScreenResult>(page, "see_screen")
      expect(screen.controls).toHaveLength(28)
      expect(screen.more).toBeUndefined()
      expect(screen.closed).toEqual(['tab "General"', 'tab "Notifications"'])
      expect(screen.controls.join("\n")).toContain('button "Actions for Priya Shah" (closed) row "Priya Shah Member" in Members')
    })

    test("finds controls by text, also behind closed places", async ({ page }) => {
      const open = await call<FindResult>(page, "find", { text: "Deploy failures" })
      expect(open.found).toHaveLength(0)
      const closed = await call<FindResult>(page, "find", { text: "Deploy failures", closed: true })
      expect(closed.found).toHaveLength(2)
      expect(closed.found.join("\n")).toContain('behind tab "Notifications" > section "Slack"')
    })
  })
}
