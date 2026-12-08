import { expect, type Page } from "@playwright/test"

const TURN_MS = 200_000

async function openPage(page: Page, path: string) {
  await page.goto(path)
  await page.waitForFunction(() => "agentUI" in window)
  await expect(page.getByRole("textbox", { name: "Message to the assistant" })).toBeVisible()
}

async function send(page: Page, prompt: string) {
  await page.getByRole("button", { name: prompt }).click()
  await expect(page.getByRole("textbox", { name: "Message to the assistant" })).toHaveValue(prompt)
  await page.getByRole("button", { name: "Send" }).click()
  await expect(page.locator(".chat")).toHaveAttribute("data-running", "true")
}

async function answer(page: Page, choice: "Allow" | "Deny") {
  const approval = page.getByRole("group", { name: "Approve the agent's step" })
  await expect(approval).toBeVisible({ timeout: TURN_MS })
  await approval.getByRole("button", { name: choice }).click()
}

async function finished(page: Page) {
  await expect(page.locator(".chat")).toHaveAttribute("data-running", "false", { timeout: TURN_MS })
}

async function goVia(page: Page, label: string) {
  await page.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: new RegExp(`^${label}`) }).click()
}

export { answer, finished, goVia, openPage, send, TURN_MS }
