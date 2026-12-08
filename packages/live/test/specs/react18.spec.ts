import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    __reactVersion: string;
  }
}

test("on React 18 the instrumented app logs no ref warning and the live layer still finds data and anchors", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Items" })).toBeVisible();
  expect(await page.evaluate(() => window.__reactVersion)).toMatch(/^18\./);

  const mounted = await page.evaluate(() => window.__live.mounted().map((item) => `${item.id}<${item.parent}`));
  expect(mounted.sort()).toEqual(["App<null", "List<App", "PayeeInput<App"]);
  expect(await page.evaluate(() => window.__live.element("List")?.tagName)).toBe("UL");
  expect(await page.evaluate(() => window.__live.element("App")?.tagName)).toBe("MAIN");
  expect(await page.evaluate(() => window.__live.data("items").find((entry) => entry.id === "List.items")?.count)).toBe(2);

  const around = await page.evaluate(() =>
    window.__live.propsAt(document.querySelector("input")!).map((item) => ({ component: item.component, root: item.root.tagName, props: item.props })),
  );
  expect(around).toEqual([
    { component: "PayeeInput", root: "DIV", props: { field: "payee" } },
    { component: "App", root: "MAIN", props: {} },
  ]);

  await page.getByRole("button", { name: "Add" }).click();
  await expect.poll(() => page.evaluate(() => window.__live.data("items").find((entry) => entry.id === "List.items")?.count)).toBe(3);
  expect(problems).toEqual([]);
});
