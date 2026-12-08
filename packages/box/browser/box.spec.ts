import { expect, test } from "@playwright/test";

type Results = Record<string, unknown> & { violations: string[] };

test("the box runs scripts and components under script-src 'self' with no eval", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toBe("default-src 'self'; script-src 'self'");
  await page.waitForFunction(() => "__results" in window, null, { timeout: 30_000 });
  const results = await page.evaluate(() => (window as unknown as { __results: Results }).__results);

  expect(results.pageEval).toBe("blocked: EvalError");
  expect(results.evalViolations).toEqual(["script-src eval"]);

  expect(results.script).toEqual({ value: ["pressed Archive", "pressed Undo"] });
  expect(results.pressed).toEqual(["Archive", "Undo"]);
  expect(results.syntaxError).toEqual({ error: { message: "SyntaxError: unexpected token in expression: ';'", line: 2 } });
  expect(results.runtimeError).toEqual({ error: { message: "ReferenceError: 'missing' is not defined", line: 3 } });
  expect(results.endlessLoop).toMatchObject({ error: { message: "Step budget exceeded" } });
  expect(results.deepRecursion).toEqual({ error: { message: "InternalError: stack overflow", line: 2 } });
  expect(results.afterStops).toEqual({ value: "alive" });
  expect(results.escapes).toEqual({
    value: {
      globals: Array(9).fill("undefined"),
      walk: ["undefined", "undefined"],
      hostWalk: ["undefined", "undefined"],
    },
  });
  expect(results.dynamicImport).toMatchObject({ error: { message: expect.stringMatching(/module|import/i) } });
  expect(results.component).toBe("rendered");

  const button = page.getByRole("button");
  await expect(button).toHaveText("Clicks: 0");
  await button.click();
  await expect(button).toHaveText("Clicks: 1");
  await button.click();
  await expect(button).toHaveText("Clicks: 2");
  expect(await page.evaluate(() => (window as unknown as { __reported: number[] }).__reported)).toEqual([1, 2]);

  const after = await page.evaluate(() => (window as unknown as { __results: Results }).__results.violations);
  expect(after).toEqual([]);
});
