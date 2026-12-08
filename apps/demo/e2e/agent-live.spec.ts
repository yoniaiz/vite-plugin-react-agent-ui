import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type {} from "vite-plugin-react-agent-ui/client";
import { expect, test, type Page } from "@playwright/test";
import { preview, type PreviewServer } from "vite";

type RunAnswer = Awaited<ReturnType<NonNullable<Window["agentUI"]>["run"]>>;
type Mode = "dev" | "prod-csp";

const DEMO = fileURLToPath(new URL("..", import.meta.url));
const STRICT_CSP = "script-src 'self'; object-src 'none'; base-uri 'self'";
const PREVIEW_PORT = 6280;
const TRANSACTIONS_TOTAL = 735861.01;

function run(page: Page, script: string): Promise<RunAnswer> {
  return page.evaluate((input) => window.agentUI!.run({ script: input }), script);
}

function value<T>(answer: RunAnswer): T {
  if (!answer.ok) throw new Error(`expected the script to succeed, got ${JSON.stringify(answer)}`);
  return answer.value as T;
}

async function openApp(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(() => Boolean(window.agentUI));
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
}

for (const mode of ["dev", "prod-csp"] as Mode[]) {
  test.describe(mode, () => {
    let server: PreviewServer | undefined;
    let base = "http://localhost:5500";
    let problems: string[] = [];

    test.beforeAll(async ({}, info) => {
      if (mode === "dev") return;
      if (!existsSync(`${DEMO}/dist/index.html`)) throw new Error("Build the demo first: pnpm --filter demo build");
      server = await preview({
        root: DEMO,
        logLevel: "warn",
        preview: { port: PREVIEW_PORT + info.workerIndex, strictPort: true, headers: { "Content-Security-Policy": STRICT_CSP } },
      });
      base = server.resolvedUrls!.local[0].replace(/\/$/, "");
    });

    test.afterAll(async () => {
      await server?.close();
    });

    test.beforeEach(async ({ page }) => {
      problems = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") problems.push(message.text());
      });
      page.on("pageerror", (error) => problems.push(error.message));
    });

    test("see_screen shows the page's data as shape and a small sample, and lists the app's actions", async ({ page }) => {
      await openApp(page, `${base}/invoices`);
      const screen = await page.evaluate(() => window.agentUI!.see_screen());
      const invoices = screen.data!.find((entry) => entry.id === "InvoicesScreen.useInvoices")!;
      expect(invoices.shape).toMatch(/^array\(40\) of \{ id: string, number: string/);
      expect((invoices.sample as unknown[]).length).toBe(3);
      expect(JSON.stringify(invoices).length).toBeLessThan(1500);
      expect(screen.actions).toEqual(
        expect.arrayContaining(["updateInvoice(id: string, update: InvoiceUpdate)", "selectInvoice(id: string | null)", "deleteInvoice(id: string)", expect.stringMatching(/^InvoicesScreen\.useOpenInvoice\(\w+\)$/)]),
      );
      expect(screen.note).toContain("data(words)");
      const tools = await page.evaluate(() => window.agentUI!.tools.map((tool) => tool.name));
      expect(tools).toEqual(["run", "see_screen", "find", "see_app"]);
      expect(problems).toEqual([]);
    });

    test("a script totals a column over 1,000 rows in the page and returns one number in under 500 characters", async ({ page }) => {
      await openApp(page, `${base}/transactions`);
      const answer = await run(page, `const rows = await data("transactions");\nlet total = 0;\nfor (const row of rows) total += row.amount;\nreturn { rows: rows.length, total: Math.round(total * 100) / 100 };`);
      expect(value(answer)).toEqual({ rows: 1000, total: TRANSACTIONS_TOTAL });
      const returned = JSON.stringify(answer);
      console.log(`returned ${returned.length} characters: ${returned}`);
      expect(returned.length).toBeLessThan(500);
    });

    test("secret and hidden marks hold for data: no secret in a sample or a script result, and hidden regions give nothing", async ({ page }) => {
      await openApp(page, `${base}/settings/profile`);
      await page.getByRole("textbox", { name: "Password" }).fill("hunter2-secret");
      await page.getByRole("button", { name: /save/i }).click();
      await page.waitForTimeout(600);
      const profile = value<Record<string, unknown>>(await run(page, `return await data("profile")`));
      expect(profile).toMatchObject({ password: "[redacted]", cardNumber: "[redacted]", name: "Maya Chen" });
      const screen = JSON.stringify(await page.evaluate(() => window.agentUI!.see_screen()));
      expect(screen).not.toContain("hunter2-secret");
      expect(screen).not.toMatch(/4242 ?4242/);

      await openApp(page, `${base}/invoices`);
      await page.evaluate(() => document.querySelector("main")!.setAttribute("data-agent-secret", ""));
      const secret = value<Record<string, unknown>[]>(await run(page, `return (await data("invoices")).slice(0, 2)`));
      expect(JSON.stringify(secret)).not.toContain("INV-");
      expect(secret[0].number).toBe("[redacted]");
      await page.evaluate(() => {
        const main = document.querySelector("main")!;
        main.removeAttribute("data-agent-secret");
        main.setAttribute("data-agent-hidden", "");
      });
      const hidden = await page.evaluate(() => window.agentUI!.see_screen());
      expect((hidden.data ?? []).map((entry) => entry.component)).toEqual(["AppLayout"]);
      expect((hidden.actions ?? []).filter((action) => action.startsWith("InvoicesScreen."))).toEqual([]);
      const missing = await run(page, `return await data("invoices")`);
      expect(missing.ok).toBe(false);
      expect(missing.error!.message).toContain('no data on the page matches "invoices"');
    });

    test("instrumentation on the Transactions screen: what is instrumented, and the screen still loads cleanly", async ({ page }) => {
      await openApp(page, `${base}/transactions`);
      const screen = await page.evaluate(() => window.agentUI!.see_screen());
      const components = [...new Set((screen.data ?? []).map((entry) => entry.component))];
      console.log(`instrumented on Transactions: ${components.join(", ")}`);
      expect(components).toEqual(expect.arrayContaining(["AppLayout", "TransactionsScreen"]));
      const timing = await page.evaluate(async () => {
        const start = performance.now();
        await window.agentUI!.run({ script: 'await go("/"); await go("/transactions")' });
        return performance.now() - start;
      });
      console.log(`go to Dashboard and back to Transactions (1,000 rows): ${Math.round(timing)} ms`);
      expect(problems).toEqual([]);
    });
  });
}
