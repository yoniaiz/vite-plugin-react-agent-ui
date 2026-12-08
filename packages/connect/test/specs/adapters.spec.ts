import { expect, test, type Page } from "@playwright/test"

type Flow = { name: string; path: string; send(page: Page, text: string): Promise<void>; stop(page: Page): Promise<void> }

const SAVE = JSON.stringify({ script: 'await toggle("Email alerts", false); await choose("Plan", "Pro"); await press("Save"); return "saved"' })
const DELETE = JSON.stringify({ script: 'await press("Delete account"); return "deleted"' })
const RENDER = JSON.stringify({
  script: `const shown = await render('<Button onClick={() => sendEvent("picked", { plan: "Team" })}>Pick Team</Button>', { title: "Pick a plan" }); return shown.id`,
})
const CONFIRM = "Deletes the account for good."

async function composerSend(page: Page, text: string) {
  await page.getByLabel("Message to the assistant").fill(text)
  await page.getByRole("button", { name: "Send" }).click()
}

const ownComposer = { send: composerSend, stop: (page: Page) => page.getByRole("button", { name: "Stop" }).click() }

const flows: Flow[] = [
  { name: "plain tool list", path: "/plain/", ...ownComposer },
  { name: "AI SDK, model on the server", path: "/ai-sdk/", ...ownComposer },
  { name: "AI SDK, agent in the page", path: "/ai-sdk-page/", ...ownComposer },
  { name: "assistant-ui", path: "/assistant-ui/", ...ownComposer },
  { name: "AG-UI", path: "/ag-ui/", ...ownComposer },
  {
    name: "CopilotKit",
    path: "/copilotkit/",
    async send(page, text) {
      const input = page.locator(".chat").getByRole("textbox")
      await input.fill(text)
      await input.press("Enter")
    },
    stop: (page) => page.locator(".chat").getByRole("button", { name: "Stop", exact: true }).click(),
  },
]

const saved = (page: Page) => page.getByTestId("saved").textContent().then((text) => JSON.parse(text ?? "{}"))
const chat = (page: Page) => page.locator(".chat")

for (const flow of flows) {
  test.describe(flow.name, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(flow.path)
      await expect(page.getByTestId("saved")).toContainText("Maya")
      await page.waitForFunction(() => Array.isArray((window as { agentUI?: { tools?: unknown } }).agentUI?.tools))
    })

    test("a tool call runs in the page and its result goes back to the model", async ({ page }) => {
      await flow.send(page, `/call run ${SAVE}`)
      await expect.poll(() => saved(page)).toMatchObject({ alerts: false, plan: "Pro" })
      await expect(chat(page)).toContainText("Result of run")
      await expect(chat(page)).toContainText('"ok":true')
    })

    if (flow.name === "AI SDK, agent in the page") return

    test("a step that needs a person asks in the chat, and Allow lets it run", async ({ page }) => {
      await flow.send(page, `/call run ${DELETE}`)
      const ask = chat(page).getByRole("group", { name: "Approve the agent's step" })
      await expect(ask).toContainText(CONFIRM)
      await ask.getByRole("button", { name: "Allow" }).click()
      await expect.poll(() => saved(page)).toMatchObject({ deleted: true })
      await expect(ask).toHaveCount(0)
      await expect(chat(page)).toContainText("Result of run")
    })

    test("Deny refuses the step and the model hears it", async ({ page }) => {
      await flow.send(page, `/call run ${DELETE}`)
      const ask = chat(page).getByRole("group", { name: "Approve the agent's step" })
      await ask.getByRole("button", { name: "Deny" }).click()
      await expect(chat(page)).toContainText("Result of run")
      await expect(chat(page)).toContainText("the person said no")
      expect(await saved(page)).toMatchObject({ deleted: false })
    })

    test("stopping the turn ends the waiting approval", async ({ page }) => {
      await flow.send(page, `/call run ${DELETE}`)
      const ask = chat(page).getByRole("group", { name: "Approve the agent's step" })
      await expect(ask).toContainText(CONFIRM)
      await flow.stop(page)
      await expect(ask).toHaveCount(0)
      await page.waitForTimeout(500)
      expect(await saved(page)).toMatchObject({ deleted: false })
      expect(await page.evaluate(() => (window as { __saved?: { deleted: boolean } }).__saved?.deleted ?? false)).toBe(false)
    })

    if (flow.name === "plain tool list") return

    // Rendering is phase 2 and not wired in: see specs/agent-ui/phase-2-rendering.md.
    test.skip("an event from a rendered view is pushed to the agent", async ({ page }) => {
      await flow.send(page, `/call run ${RENDER}`)
      await expect(chat(page)).toContainText("Result of run")
      await page.getByRole("button", { name: "Pick Team" }).click()
      await expect(chat(page)).toContainText("Got the event")
      await expect(chat(page)).toContainText('"name":"picked"')
    })
  })
}

test("a step that needs a person, from a source with no one to ask, says it needs a person", async ({ page }) => {
  await page.goto("/plain/")
  await expect(page.getByTestId("saved")).toContainText("Maya")
  await composerSend(page, `/call run ${SAVE}`)
  await expect(chat(page)).toContainText("Result of run")
  const answer = await page.evaluate(
    (input) => (window as unknown as { agentUI: { call(name: string, input: unknown, options: { source: string }): Promise<unknown> } }).agentUI.call("run", input, { source: "mcp" }),
    JSON.parse(DELETE)
  )
  expect(JSON.stringify(answer)).toContain(`needs a person: ${CONFIRM}`)
  expect(JSON.stringify(answer)).not.toContain("the person said no")
  await expect(chat(page).getByRole("group", { name: "Approve the agent's step" })).toHaveCount(0)
  expect(await saved(page)).toMatchObject({ deleted: false })
})
