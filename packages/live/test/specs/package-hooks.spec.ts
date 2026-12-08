import { expect, test } from "@playwright/test";
import type { Live, LiveChange } from "../../src/types.ts";

declare global {
  interface Window {
    __live: Live;
    __changes: LiveChange[];
  }
}

test("list data held by a package's hook is seen where an app component calls the hook", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "16 reviews" })).toBeVisible();

  const mounted = await page.evaluate(() => window.__live.mounted().map((item) => ({ id: item.id, data: item.data })));
  expect(mounted).toEqual(
    expect.arrayContaining([
      { id: "ReviewsTitle", data: ["ReviewsTitle.useListContext"] },
      { id: "Toolbar", data: ["Toolbar.useListContext"] },
    ]),
  );

  const reviews = await page.evaluate(() => window.__live.data("reviews").find((entry) => entry.id === "ReviewsTitle.useListContext"));
  expect(reviews?.from).toBe("hook useListContext from list-kit");
  expect(reviews?.shape).toMatch(/^\{ data: array\(16\) of /);
  const whole = await page.evaluate(() => window.__live.read("ReviewsTitle useListContext") as { data: { rating: number }[] });
  expect(whole.data.filter((review) => review.rating === 1)).toHaveLength(4);

  const callbacks = await page.evaluate(() => window.__live.callbacks("Toolbar").map((item) => item.name));
  expect(callbacks).not.toContain("useListContext.setFilter");

  await page.evaluate(() => {
    window.__changes = [];
    window.__live.subscribe("reviews", (change) => window.__changes.push(change));
  });
  await page.getByRole("button", { name: "Pending only" }).click();
  await expect(page.getByRole("heading", { name: "4 reviews" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__changes.flatMap((change) => change.changed))).toContain("ReviewsTitle");
  const pending = await page.evaluate(() => window.__live.data("reviews").find((entry) => entry.id === "ReviewsTitle.useListContext"));
  expect(pending?.shape).toMatch(/^\{ data: array\(4\) of /);

  expect(problems).toEqual([]);
});
