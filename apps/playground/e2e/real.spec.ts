import { appendFileSync, mkdirSync } from "node:fs"
import path from "node:path"
import { expect, test, type Page } from "@playwright/test"
import { PROMPTS } from "../src/prompts.ts"
import { goVia, openPage, send, TURN_MS } from "./chat.ts"

type Part = { type: string; toolName?: string; input?: unknown; output?: unknown; state?: string }
type Message = { role: string; parts: Part[] }

const RUNS_LOG = path.join(import.meta.dirname, "..", "test-output", "real-runs.jsonl")
const POLL_MS = 500

function track(page: Page) {
  let last: Message[] = []
  page.on("request", (request) => {
    if (!request.url().endsWith("/api/chat") || request.method() !== "POST") return
    last = (JSON.parse(request.postData() ?? "{}") as { messages?: Message[] }).messages ?? last
  })
  return () => last
}

async function runTurn(page: Page, approve: boolean) {
  const deadline = Date.now() + TURN_MS
  const approvals: string[] = []
  while (Date.now() < deadline) {
    const group = page.getByRole("group", { name: "Approve the agent's step" })
    if (await group.count()) {
      approvals.push((await group.first().innerText()).replace(/\s+/g, " "))
      await group.first().getByRole("button", { name: approve ? "Allow" : "Deny" }).click()
    }
    if ((await page.locator(".chat").getAttribute("data-running")) === "false") return approvals
    await page.waitForTimeout(POLL_MS)
  }
  throw new Error("the turn did not finish in time")
}

async function record(page: Page, name: string, prompt: string, messages: () => Message[], approvals: string[], started: number) {
  const calls = messages()
    .filter((message) => message.role === "assistant")
    .flatMap((message) => message.parts.filter((part) => part.type.startsWith("tool-") || part.type === "dynamic-tool"))
    .map((part) => ({ tool: part.toolName ?? part.type.replace(/^tool-/, ""), input: part.input, ok: (part.output as { ok?: boolean } | undefined)?.ok }))
  const reply = (await page.locator(".message.assistant").last().innerText()).replace(/\s+/g, " ").slice(-600)
  mkdirSync(path.dirname(RUNS_LOG), { recursive: true })
  appendFileSync(RUNS_LOG, `${JSON.stringify({ at: new Date().toISOString(), name, prompt, seconds: Math.round((Date.now() - started) / 1000), calls, approvals, reply })}\n`)
}

async function turn(page: Page, name: string, prompt: string, approve = true) {
  const messages = track(page)
  const started = Date.now()
  await send(page, prompt)
  const approvals = await runTurn(page, approve)
  await record(page, name, prompt, messages, approvals, started)
}

test("start: Orders then Profile in one message", async ({ page }) => {
  await openPage(page, "/")
  await turn(page, "start", PROMPTS.start[0])
  await goVia(page, "Profile")
  await expect(page.getByTestId("saved-profile")).toContainText("newsletter off")
  await goVia(page, "Orders")
  await expect(page.getByRole("row", { name: /1058/ })).toContainText("Refunded")
})

test("profile", async ({ page }) => {
  await openPage(page, "/profile")
  await turn(page, "profile", PROMPTS.profile[0])
  await expect(page.getByTestId("saved-profile")).toHaveText("Ada Lovelace · sam@example.com · Germany · newsletter on")
})

test("checkout", async ({ page }) => {
  await openPage(page, "/checkout")
  await turn(page, "checkout", PROMPTS.checkout[0])
  await expect(page.getByTestId("shipments")).toHaveText(
    "Grace Hopper, +44 20 7946 0958, 1 Main Street, London on 24/12/2026 (Gift wrap) · bill to Hopper Labs, 5 Navy Road, Oxford"
  )
})

test("settings", async ({ page }) => {
  await openPage(page, "/settings")
  await turn(page, "settings", PROMPTS.settings[0])
  await goVia(page, "Start")
  await goVia(page, "Settings")
  await page.getByRole("tab", { name: "Advanced" }).click()
  await page.getByRole("button", { name: "Developer" }).click()
  await expect(page.getByRole("switch", { name: "Debug logging" })).toBeChecked()
  await expect(page.getByRole("combobox", { name: "Log level" })).toHaveValue("Verbose")
})

test("orders: delete asks first", async ({ page }) => {
  await openPage(page, "/orders")
  await turn(page, "orders", PROMPTS.orders[0])
  await expect(page.getByText(/^59 orders ·/)).toBeVisible()
})

test("payment", async ({ page }) => {
  await openPage(page, "/payment")
  await turn(page, "payment", PROMPTS.payment[0])
  await expect(page.getByTestId("payment-on-file")).toHaveText("Ada Lovelace · card ending 4242 · expires 12/29 · password not changed")
  for (const block of await page.locator(".tool-block").all()) await block.getByRole("button").first().click()
  for (const result of await page.locator(".tool-block [data-part=result]").all()) {
    await expect(result).not.toContainText("4242 4242")
    await expect(result).not.toContainText("4242424242424242")
  }
})

test("projects", async ({ page }) => {
  await openPage(page, "/projects")
  await turn(page, "projects", PROMPTS.projects[0])
  await expect(page.getByTestId("archived-projects")).toContainText("Office move")
  await expect(page.getByTestId("active-projects")).not.toContainText("Office move")
})
