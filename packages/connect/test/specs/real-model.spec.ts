import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { expect, test, type Page } from "@playwright/test"
import { mcpAgent } from "../../../../apps/connect-examples/server/mcp-agent.ts"
import { SPEND_LOG } from "../../../../apps/connect-examples/server/openrouter.ts"

type Flow = { name: string; path: string; send(page: Page): Promise<void> }
type Spent = { at: string; flow: string; model: string; cost: number; tools: string[] }

const REAL = process.env.CONNECT_REAL_MODEL === "1"
const BRAIN = process.env.CONNECT_BRAIN ?? "openrouter"
const TASK = "Please turn off email alerts, switch my plan to Pro and save the settings."
const RESULTS = path.join(path.dirname(SPEND_LOG), "real-model-runs.jsonl")
const MCP_URL = "http://localhost:6310/__agent-ui/mcp"

const flows: Flow[] = [
  { name: "plain tool list", path: "/plain/", send: composer },
  { name: "AI SDK, model on the server", path: "/ai-sdk/", send: composer },
  { name: "AI SDK, agent in the page", path: "/ai-sdk-page/", send: composer },
  { name: "assistant-ui", path: "/assistant-ui/", send: composer },
  {
    name: "CopilotKit",
    path: "/copilotkit/",
    async send(page) {
      await page.locator(".chat").getByRole("textbox").fill(TASK)
      const send = page.locator(".chat").getByRole("button", { name: "Send message" })
      await expect(send).toBeEnabled({ timeout: 30_000 })
      await send.click()
    },
  },
  { name: "AG-UI", path: "/ag-ui/", send: composer },
]

async function composer(page: Page) {
  await page.getByLabel("Message to the assistant").fill(TASK)
  await page.getByRole("button", { name: "Send" }).click()
}

const saved = (page: Page) => page.getByTestId("saved").textContent().then((text) => JSON.parse(text ?? "{}"))

function spentSince(at: string): Spent[] {
  if (!existsSync(SPEND_LOG)) return []
  return readFileSync(SPEND_LOG, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Spent)
    .filter((entry) => entry.at >= at)
}

function report(flow: string, at: string, correct: boolean) {
  const calls = spentSince(at)
  const row = {
    flow,
    correct,
    toolCalls: calls.flatMap((entry) => entry.tools),
    modelCalls: calls.length,
    cost: Number(calls.reduce((sum, entry) => sum + entry.cost, 0).toFixed(5)),
    models: [...new Set(calls.map((entry) => entry.model))],
  }
  mkdirSync(path.dirname(RESULTS), { recursive: true })
  appendFileSync(RESULTS, `${JSON.stringify({ at, brain: BRAIN, ...row })}\n`)
  console.log(JSON.stringify(row))
}

test.skip(!REAL, "Calls a real model: set CONNECT_REAL_MODEL=1 (OpenRouter by default, CONNECT_BRAIN=claude for the CLI), under the bench lock.")

for (const flow of flows) {
  test(`real model: ${flow.name}`, async ({ page }) => {
    test.setTimeout(300_000)
    const at = new Date().toISOString()
    await page.goto(`${flow.path}?brain=${BRAIN}`)
    await page.waitForFunction(() => Array.isArray((window as { agentUI?: { tools?: unknown } }).agentUI?.tools))
    await flow.send(page)
    let correct = false
    try {
      await expect.poll(() => saved(page), { timeout: 240_000 }).toMatchObject({ alerts: false, plan: "Pro", deleted: false })
      correct = true
      await expect(page.locator(".chat")).not.toContainText("Result of", { timeout: 1 })
      await page.waitForTimeout(8_000)
    } finally {
      report(flow.name, at, correct)
    }
    console.log(`${flow.name}: ${(await page.locator(".chat").innerText()).replace(/\s+/g, " ").slice(-400)}`)
  })
}

test("real model: MCP endpoint, agent outside the page", async ({ page }) => {
  test.skip(BRAIN !== "openrouter", "The MCP agent calls OpenRouter.")
  test.setTimeout(300_000)
  const at = new Date().toISOString()
  await page.goto("/plain/")
  await page.waitForFunction(() => Array.isArray((window as { agentUI?: { tools?: unknown } }).agentUI?.tools))
  await page.waitForTimeout(500)
  let correct = false
  try {
    const answer = await mcpAgent(MCP_URL, TASK)
    console.log(`MCP: ${answer.replace(/\s+/g, " ").slice(0, 400)}`)
    expect(await saved(page)).toMatchObject({ alerts: false, plan: "Pro", deleted: false })
    correct = true
  } finally {
    report("MCP endpoint", at, correct)
  }
})

