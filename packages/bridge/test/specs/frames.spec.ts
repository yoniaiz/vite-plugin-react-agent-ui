import { expect, type Page, test } from "@playwright/test"
import type { AppMapData, FindResult, RunResult, ScreenResult } from "@agent-ui/types"
import { call, open } from "./helpers"

type Shadow = { rating?: number; posted?: string; deleted?: boolean; hiddenPressed?: boolean }
type Probe = Window & { __shadow: Shadow; __prefs?: { newsletter: boolean; reply: string }; __unsubscribed?: boolean; __internal?: boolean }

const CARD_FACT = `frame "Card details", which the browser keeps apart: no script on this page can read it or act inside it, only a person can`

const screen = (path: string, component: string, extra: Partial<AppMapData["screens"][number]> = {}) => ({
  id: path,
  path,
  component,
  headings: [],
  texts: [],
  controls: [],
  links: [],
  from: [],
  ...extra,
})

const map: AppMapData = {
  note: "",
  routers: ["react-router"],
  base: "/",
  unseen: { routes: 0, translated: 0, dynamic: 0 },
  screens: [
    screen("/", "Home", { headings: ["Review and billing"] }),
    screen("/payment", "Payment", { headings: ["Payment"], controls: [{ kind: "field", label: "Card number" }] }),
  ],
}

const run = (page: Page, script: string) => call<RunResult>(page, "run", { script })
const setMap = (page: Page) =>
  page.evaluate((map) => (window as unknown as { __agent: { setAppMap(map: AppMapData): void } }).__agent.setAppMap(map), map)
const shadow = (page: Page) => page.evaluate(() => (window as unknown as Probe).__shadow)
const parentState = (page: Page) =>
  page.evaluate(() => {
    const probe = window as unknown as Probe
    return { prefs: probe.__prefs ?? null, unsubscribed: probe.__unsubscribed ?? false, internal: probe.__internal ?? false }
  })

test.beforeEach(async ({ page }) => {
  await open(page, "frames")
  await page.frameLocator('iframe[title="Email preferences"]').getByText("Newsletter").waitFor()
})

test.describe("open shadow roots", () => {
  test("press reaches a button inside a web component", async ({ page }) => {
    const result = await run(page, `await press("4 stars")`)
    expect(result.error).toBeUndefined()
    expect((await shadow(page)).rating).toBe(4)
  })

  test("fill reaches an input inside a web component, and its form submits", async ({ page }) => {
    const result = await run(page, `await fill("Review title", "Great value")\nawait press("Post review")`)
    expect(result.error).toBeUndefined()
    expect((await shadow(page)).posted).toBe("Great value")
  })

  test("see_screen lists the shadow controls with their places", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain('button "4 stars" in Your review > Rating')
    expect(screen.controls).toContain('field "Review title" = "" in Your review')
  })

  test("marks inside a shadow root hold: confirm, secret, hidden", async ({ page }) => {
    const refused = await run(page, `await press("Delete review")`)
    expect(refused.ok).toBe(false)
    expect(refused.error?.message).toContain("needs a person: Deletes the review for everyone.")
    expect((await shadow(page)).deleted).toBeUndefined()

    const text = JSON.stringify(await call<ScreenResult>(page, "see_screen"))
    expect(text).toContain('field \\"Coupon code\\" = \\"[redacted]\\"')
    expect(text).not.toContain("SAVE-9876")
    expect(text).not.toContain("Moderator tools")
    expect(text).not.toContain("Wipe cache")

    const hidden = await run(page, `await press("Moderator tools")`)
    expect(hidden.ok).toBe(false)
    expect((await shadow(page)).hiddenPressed).toBeUndefined()
  })
})

test.describe("same-origin frames", () => {
  test("toggle and press act inside the frame", async ({ page }) => {
    const result = await run(page, `await toggle("Newsletter", true)\nawait fill("Reply-to", "ops@example.com")\nawait press("Save preferences")`)
    expect(result.error).toBeUndefined()
    expect((await parentState(page)).prefs).toEqual({ newsletter: true, reply: "ops@example.com" })
  })

  test("the app keeps rendering after it removes a frame the bridge acted in", async ({ page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    const result = await run(page, `await toggle("Newsletter", true)\nawait fill("Reply-to", "ops@example.com")\nawait press("Save preferences")`)
    expect(result.error).toBeUndefined()
    const showPrefs = (open: boolean) => page.evaluate((open) => (window as unknown as { __showPrefs(open: boolean): void }).__showPrefs(open), open)
    await showPrefs(false)
    await expect(page.getByText("Preferences closed")).toBeVisible()
    await showPrefs(true)
    await expect(page.frameLocator('iframe[title="Email preferences"]').getByText("Newsletter")).toBeVisible()
    expect(errors).toEqual([])
  })

  test("see_screen shows the frame as the place", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.controls).toContain('checkbox "Newsletter" off in Email preferences')
    const found = await run(page, `return (await find("Newsletter")).map((item) => item.place)`)
    expect(found.value).toEqual(["Email preferences"])
  })

  test("marks inside a same-origin frame hold: confirm, secret, hidden", async ({ page }) => {
    const refused = await run(page, `await press("Unsubscribe from all")`)
    expect(refused.ok).toBe(false)
    expect(refused.error?.message).toContain("needs a person: Unsubscribes this address from every list.")

    const text = JSON.stringify(await call<ScreenResult>(page, "see_screen"))
    expect(text).toContain('field \\"Mail token\\" = \\"[redacted]\\"')
    expect(text).not.toContain("tok-frame-555")
    expect(text).not.toContain("Internal reset")

    const hidden = await run(page, `await press("Internal reset")`)
    expect(hidden.ok).toBe(false)
    expect(await parentState(page)).toEqual({ prefs: null, unsubscribed: false, internal: false })
  })
})

test.describe("cross-origin frames", () => {
  test("a target not found leads with the frame no script can reach, and names it", async ({ page }) => {
    const result = await run(page, `await fill("Card number", "4242 4242 4242 4242")`)
    expect(result.ok).toBe(false)
    const message = result.error?.message ?? ""
    expect(message.startsWith(`Line 1: fill "Card number" failed: the screen shows ${CARD_FACT}.`)).toBe(true)
    expect(message).not.toMatch(/nothing (on the page )?is called/)
    const card = await page.frameLocator('iframe[title="Card details"]').locator("#card").inputValue()
    expect(card).toBe("")
  })

  test("see_screen lists the frame no script can reach, and not the hidden ones", async ({ page }) => {
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.unreachable).toEqual([CARD_FACT])
    const text = JSON.stringify(screen)
    for (const hidden of ["Marked hidden", "Aria hidden", "Not displayed"]) expect(text).not.toContain(hidden)
  })

  test("find names the frame when nothing fits, and when something does", async ({ page }) => {
    const none = await call<FindResult>(page, "find", { text: "Card number" })
    expect(none.found).toEqual([])
    expect(none.message).toMatch(/^Nothing fits/)
    expect(none.unreachable).toEqual([CARD_FACT])
    const some = await call<FindResult>(page, "find", { text: "Newsletter" })
    expect(some.found.length).toBe(1)
    expect(some.unreachable).toEqual([CARD_FACT])
  })

  test("see() and find() in a script carry the frame in the answer", async ({ page }) => {
    const seen = await run(page, `return (await see()).some((item) => item.name === "Card number")`)
    expect(seen.value).toBe(false)
    expect(seen.unreachable).toEqual([CARD_FACT])
    const found = await run(page, `return (await find("Pay")).length`)
    expect(found.value).toBe(0)
    expect(found.unreachable).toEqual([CARD_FACT])
    const acted = await run(page, `await toggle("Newsletter", true)`)
    expect(acted.unreachable).toBeUndefined()
  })

  test("the app map's other screen stays a fact after the frame, not an instruction", async ({ page }) => {
    await setMap(page)
    const result = await run(page, `await fill("Card number", "4242 4242 4242 4242")`)
    const message = result.error?.message ?? ""
    expect(message.startsWith(`Line 1: fill "Card number" failed: the screen shows ${CARD_FACT}.`)).toBe(true)
    expect(message).toContain(`/payment (field "Card number"): go("/payment")`)
    expect(message).not.toContain("Go there first")
  })

  test("a frame inside an open shadow root is listed with its origin", async ({ page }) => {
    await page.evaluate(() => {
      const host = document.createElement("div")
      document.querySelector("main")!.append(host)
      host.attachShadow({ mode: "open" }).innerHTML = `<iframe title="Wallet" src="http://127.0.0.1:6110/?screen=none" style="width:300px;height:100px"></iframe>`
    })
    await page.waitForFunction(() => {
      const frame = document.querySelector("main > div:last-child")?.shadowRoot?.querySelector("iframe")
      return frame?.contentDocument === null
    })
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.unreachable).toEqual([
      CARD_FACT,
      `frame "Wallet" from http://127.0.0.1:6110, which the browser keeps apart: no script on this page can read it or act inside it, only a person can`,
    ])
  })

  test("once the frame is hidden, every answer is as on a page without one", async ({ page }) => {
    await setMap(page)
    await page.evaluate(() => document.querySelector('iframe[title="Card details"]')!.setAttribute("data-agent-hidden", ""))
    const screen = await call<ScreenResult>(page, "see_screen")
    expect(screen.unreachable).toBeUndefined()
    const none = await call<FindResult>(page, "find", { text: "Card number" })
    expect(none).toEqual({ found: [], message: `Nothing fits; add "closed": true to look in closed tabs, sections and table pages.` })
    const result = await run(page, `await fill("Card number", "4242 4242 4242 4242")`)
    expect(result.unreachable).toBeUndefined()
    expect(result.error?.message).toBe(
      `Line 1: fill "Card number" failed: nothing on the page is called "Card number". The app map has it on another screen: /payment (field "Card number"): go("/payment"). Go there first, then retry the step.`
    )
  })
})

test.describe("the app's own clipboard", () => {
  const untouched = (page: Page) =>
    page.evaluate(() => {
      const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Email preferences"]')!.contentWindow as Window & typeof globalThis
      const native = (view: Window & typeof globalThis) =>
        Object.getOwnPropertyDescriptor(view.navigator, "clipboard") === undefined &&
        Object.getPrototypeOf(view.navigator.clipboard) === view.Clipboard.prototype
      return { page: native(window), frame: native(frame) }
    })
  const real = (page: Page, write?: string) =>
    page.evaluate((write) => {
      const clipboard = Object.getOwnPropertyDescriptor(Navigator.prototype, "clipboard")!.get!.call(navigator) as Clipboard
      return write === undefined ? clipboard.readText() : clipboard.writeText(write).then(() => write)
    }, write)

  test.beforeEach(async ({ page }) => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
    await real(page, "before")
  })

  test("a Copy button on the page still reaches the real clipboard after a run", async ({ page }) => {
    const result = await run(page, `await press("4 stars")`)
    expect(result.error).toBeUndefined()
    expect((await untouched(page)).page).toBe(true)
    await page.getByRole("button", { name: "Copy link" }).click()
    await expect.poll(() => real(page)).toBe("https://example.com/review/42")
  })

  test("a Copy button in a same-origin frame still reaches the real clipboard after a run there", async ({ page }) => {
    const result = await run(page, `await toggle("Newsletter", true)\nawait fill("Reply-to", "ops@example.com")`)
    expect(result.error).toBeUndefined()
    expect(await untouched(page)).toEqual({ page: true, frame: true })
    await page.frameLocator('iframe[title="Email preferences"]').getByRole("button", { name: "Copy address" }).click()
    await expect.poll(() => real(page)).toBe("prefs@example.com")
  })
})
