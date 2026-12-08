import { expect, test } from "@playwright/test";

test("chromium loads a page and reads its heading", async ({ page }) => {
  await page.goto("data:text/html,<h1>Agent UI smoke</h1>");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Agent UI smoke");
});
