import { expect, test, type Page } from "@playwright/test"
import { PROMPTS } from "../src/prompts.ts"
import { answer, finished, goVia, openPage, send } from "./chat.ts"

async function done(page: Page) {
  await finished(page)
  await expect(page.locator(".message.assistant").last()).toContainText("Done.")
}

test("start: one message spans Orders and Profile", async ({ page }) => {
  await openPage(page, "/")
  await send(page, PROMPTS.start[0])
  await done(page)
  await expect(page).toHaveURL(/\/profile$/)
  await expect(page.getByTestId("saved-profile")).toContainText("newsletter off")
  await goVia(page, "Orders")
  await expect(page.getByRole("row", { name: /1058/ })).toContainText("Refunded")
})

test("profile: fills, selects and saves", async ({ page }) => {
  await openPage(page, "/profile")
  await send(page, PROMPTS.profile[0])
  await done(page)
  await expect(page.getByTestId("saved-profile")).toHaveText("Ada Lovelace · sam@example.com · Germany · newsletter on")
})

test("checkout: conditional billing, date, combobox, multi-select", async ({ page }) => {
  await openPage(page, "/checkout")
  await send(page, PROMPTS.checkout[0])
  await done(page)
  await expect(page.getByTestId("shipments")).toHaveText(
    "Grace Hopper, +44 20 7946 0958, 1 Main Street, London on 24/12/2026 (Gift wrap) · bill to Hopper Labs, 5 Navy Road, Oxford"
  )
})

test("settings: a switch behind a closed tab and a closed section", async ({ page }) => {
  await openPage(page, "/settings")
  await send(page, PROMPTS.settings[0])
  await done(page)
  await goVia(page, "Start")
  await goVia(page, "Settings")
  await page.getByRole("tab", { name: "Advanced" }).click()
  await page.getByRole("button", { name: "Developer" }).click()
  await expect(page.getByRole("switch", { name: "Debug logging" })).toBeChecked()
  await expect(page.getByRole("combobox", { name: "Log level" })).toHaveValue("Verbose")
})

test("settings: probing Language and choosing Hebrew leave English and list עברית", async ({ page }) => {
  await openPage(page, "/settings")
  const run = (script: string) =>
    page.evaluate((script) => (window as unknown as { agentUI: { call(name: string, input: unknown): Promise<{ ok: boolean; error?: { message: string } }> } }).agentUI.call("run", { script }), script)
  for (const option of ["__list_options__", "Hebrew"]) {
    const result = await run(`await choose("Language", "${option}")`)
    expect(result.ok).toBe(false)
    expect(result.error?.message).toContain(`there is no option "${option}"`)
    expect(result.error?.message).toContain('"עברית"')
    await expect(page.getByRole("combobox", { name: "Language" })).toHaveValue("English")
  }
  const seen = await page.evaluate(() => (window as unknown as { agentUI: { call(name: string): Promise<{ controls: string[] }> } }).agentUI.call("see_screen"))
  expect(seen.controls.join("\n")).toContain('select "Language" = "English" options "English", "Deutsch", "Français", "Español", "עברית"')
})

test("orders: deleting asks a person; Allow deletes", async ({ page }) => {
  await openPage(page, "/orders")
  await send(page, PROMPTS.orders[0])
  await answer(page, "Allow")
  await done(page)
  await expect(page.getByText(/^59 orders ·/)).toBeVisible()
})

test("orders: Deny keeps the order", async ({ page }) => {
  await openPage(page, "/orders")
  await send(page, PROMPTS.orders[0])
  await answer(page, "Deny")
  await finished(page)
  await expect(page.locator(".message.assistant").last()).toContainText("the person said no")
  await expect(page.getByText(/^60 orders ·/)).toBeVisible()
})

test("payment: secret fields are filled, never read back", async ({ page }) => {
  await openPage(page, "/payment")
  await send(page, PROMPTS.payment[0])
  await done(page)
  await expect(page.getByTestId("payment-on-file")).toHaveText("Ada Lovelace · card ending 4242 · expires 12/29 · password not changed")
  await page.locator(".tool-block").getByRole("button").first().click()
  const result = page.locator(".tool-block [data-part=result]")
  await expect(result).toBeVisible()
  await expect(result).not.toContainText("4242 4242")
  await expect(result).not.toContainText("4242424242424242")
})

test("projects: archive waits for the Undo notice to close", async ({ page }) => {
  await openPage(page, "/projects")
  await send(page, PROMPTS.projects[0])
  await done(page)
  await expect(page.getByTestId("archived-projects")).toContainText("Office move")
  await expect(page.getByTestId("active-projects")).not.toContainText("Office move")
})

test("reset demo data restores the seed", async ({ page }) => {
  await openPage(page, "/profile")
  await send(page, PROMPTS.profile[0])
  await done(page)
  await page.getByRole("button", { name: "Reset demo data" }).click()
  await expect(page.getByTestId("saved-profile")).toHaveText("Sam Rivera · sam@example.com · Spain · newsletter on")
})

test("a server error shows in the chat", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.fulfill({ status: 500, body: "OPENROUTER_API_KEY is not set: add it to the repository's .env" }))
  await openPage(page, "/profile")
  await page.getByRole("button", { name: PROMPTS.profile[0] }).click()
  await page.getByRole("button", { name: "Send" }).click()
  await expect(page.locator(".message-error")).toContainText("OPENROUTER_API_KEY is not set")
})

test("board: drags a card to another column", async ({ page }) => {
  await openPage(page, "/board")
  await send(page, PROMPTS.board[0])
  await done(page)
  await expect(page.getByTestId("column-Done")).toContainText("Write docs")
  await expect(page.getByTestId("column-To do")).not.toContainText("Write docs")
})

test("display: sets a slider and a radio group", async ({ page }) => {
  await openPage(page, "/display")
  await send(page, PROMPTS.display[0])
  await done(page)
  await expect(page.getByTestId("display")).toHaveText("Volume 70 · price 10 to 90 · theme Dark")
})

test("embeds: a web component's shadow DOM, then a same-origin iframe", async ({ page }) => {
  await openPage(page, "/embeds")
  const received = page.getByLabel("What the page received")
  await send(page, PROMPTS.embeds[0])
  await done(page)
  await expect(received).toContainText("Rating: 4 of 5")
  await expect(received).toContainText('Review: "Great value"')
  await send(page, PROMPTS.embeds[1])
  await done(page)
  await expect(received).toContainText("newsletter on, product updates on")
  await goVia(page, "Payment")
  await goVia(page, "Embeds")
  await expect(page.getByLabel("What the page received")).toContainText("Rating: 4 of 5")
})
