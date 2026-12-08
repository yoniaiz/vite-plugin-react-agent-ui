import { expect, test } from "@playwright/test"

const screens = ["react-base-ui", "react-ark-ui", "react-ui-sdk"]

for (const screen of screens) {
  test(`${screen} opens by name`, async ({ page }) => {
    await page.goto(`/?screen=${screen}`)
    await expect(page.locator("body[data-mounted]")).toBeAttached()
    await expect(page.getByRole("button", { name: "Save settings" })).toBeVisible()
  })
}

const bridgeScreens = [
  ["react-base-ui-bridge", ["operate", "see_screen", "find"]],
  ["react-ark-ui-bridge", ["operate", "see_screen", "find"]],
  ["react-base-ui-bridge-run", ["run", "see_screen", "find"]],
  ["react-ark-ui-bridge-run", ["run", "see_screen", "find"]],
] as const

for (const [screen, tools] of bridgeScreens) {
  test(`${screen} replaces the agent tools with the bridge's`, async ({ page }) => {
    await page.goto(`/?screen=${screen}&agent`)
    await expect(page.locator("body[data-mounted]")).toBeAttached()
    const names = await page.evaluate(() =>
      (window as unknown as { __agentTools: { name: string }[] }).__agentTools.map((tool) => tool.name)
    )
    expect(names).toEqual(tools)
  })
}
