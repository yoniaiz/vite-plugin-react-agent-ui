import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type {} from "vite-plugin-react-agent-ui/client";
import agentUI from "vite-plugin-react-agent-ui";
import react from "@vitejs/plugin-react";
import { expect, test, type Page } from "@playwright/test";
import { createServer, preview, type PreviewServer, type ViteDevServer } from "vite";

type RunAnswer = Awaited<ReturnType<NonNullable<Window["agentUI"]>["run"]>>;
type Mode = "dev" | "prod-csp";
type Asked = { do: string; target: string; value?: unknown; confirm?: string; source: string; tool: string };

const DEMO = fileURLToPath(new URL("../..", import.meta.url));
const POWERS_CACHE = fileURLToPath(new URL("../../../../packages/vite-plugin/node_modules/.vite-demo-powers", import.meta.url));
const STRICT_CSP = "script-src 'self'; object-src 'none'; base-uri 'self'";
const PREVIEW_PORT = 6280;
const POWERS_PORT = 6290;
const TRANSACTIONS_TOTAL = 735861.01;
const CONFIRM = "Delete this invoice? It cannot be undone.";

declare global {
  interface Window {
    __asked: Asked[];
    __answer: boolean;
    __pushed: unknown[];
  }
}

const OVERDUE = `
function Overdue() {
  const invoices = useOverdueInvoices();
  const openInvoice = useOpenInvoice();
  return (
    <Stack>
      <Text data-probe="count">{invoices.length} overdue</Text>
      {invoices.map((invoice) => (
        <Button key={invoice.id} variant="subtle" onClick={() => openInvoice(invoice.id)}>{invoice.number}</Button>
      ))}
    </Stack>
  );
}`;

const QUICK_EDIT = `
function QuickEdit({ id, number, amount }) {
  const [value, setValue] = useState(String(amount));
  const [saved, setSaved] = useState("");
  async function save(event) {
    event.preventDefault();
    const next = await act("updateInvoice", id, { amount: Number(value) });
    setSaved("saved " + next.amount);
    sendEvent("saved", { id, amount: next.amount });
  }
  return (
    <form onSubmit={save}>
      <Stack>
        <Text>{number}</Text>
        <TextInput label="New amount" value={value} onChange={(event) => setValue(event.target.value)} />
        <Button type="submit">Save amount</Button>
        <Text data-probe="saved">{saved}</Text>
      </Stack>
    </form>
  );
}`;

const COUNTER = `
function Counter({ label = "start" }) {
  const [count, setCount] = useState(0);
  return (
    <Stack>
      <Text data-probe="label">{label}</Text>
      <Button onClick={() => setCount(count + 1)}>Clicked {count}</Button>
    </Stack>
  );
}`;

const NETWORK = `
function Network() {
  const [status, setStatus] = useState("waiting");
  const [stored, setStored] = useState("waiting");
  const [kept, setKept] = useStoredState("visits", 0);
  return (
    <Stack>
      <Text data-probe="network">{status}</Text>
      <Text data-probe="storage">{stored}</Text>
      <Text data-probe="kept">{kept}</Text>
      <Button onClick={() => fetch("/").then((response) => setStatus("status " + response.status), (error) => setStatus("refused: " + error.message))}>Fetch</Button>
      <Button onClick={() => appStorage.set("agent-test", "1").then(() => setStored("written"), (error) => setStored("refused: " + error.message))}>Store</Button>
      <Button onClick={() => setKept(kept + 1)}>Keep</Button>
    </Stack>
  );
}`;

function run(page: Page, script: string): Promise<RunAnswer> {
  return page.evaluate((input) => window.agentUI!.run({ script: input }), script);
}

function value<T>(answer: RunAnswer): T {
  if (!answer.ok) throw new Error(`expected the script to succeed, got ${JSON.stringify(answer)}`);
  return answer.value as T;
}

function panel(page: Page) {
  return page.getByRole("complementary", { name: "Assistant panel" });
}

async function approve(page: Page, answer: boolean) {
  await page.evaluate((yes) => {
    window.__asked = [];
    window.__answer = yes;
    window.agentUI!.setApprover((request) => {
      window.__asked.push(request as unknown as Asked);
      return window.__answer;
    });
  }, answer);
}

function asked(page: Page) {
  return page.evaluate(() => window.__asked);
}

async function openApp(page: Page, url: string) {
  await page.goto(url);
  await page.waitForFunction(() => Boolean(window.agentUI));
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
}

async function render(page: Page, source: string, title: string) {
  return value<{ id: string; shown: { text: string } }>(await run(page, `return await render(${JSON.stringify(source)}, { title: ${JSON.stringify(title)} })`));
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
      expect(tools).toContain("wait_event");
      expect(problems).toEqual([]);
    });

    test("a view of overdue invoices follows the app's data with no agent call, and its items open the invoice through the app's own action", async ({ page }) => {
      await openApp(page, `${base}/`);
      await approve(page, true);
      const result = await render(page, OVERDUE, "Overdue");
      const count = panel(page).locator("[data-probe=count]");
      const before = Number((await count.innerText()).split(" ")[0]);
      expect(before).toBeGreaterThan(1);
      expect(result.shown.text).toContain(`${before} overdue`);

      const first = panel(page).getByRole("button").filter({ hasText: /^INV-/ }).first();
      const number = await first.innerText();

      await first.click();
      await expect(page).toHaveURL(/\/invoices\/\w+$/);
      await expect(page.getByRole("heading", { level: 1, name: number })).toBeVisible();
      await page.getByRole("button", { name: "Mark as paid" }).press("Enter");
      await expect(page.getByText("Paid", { exact: true }).first()).toBeVisible();
      await expect(count).toHaveText(`${before - 1} overdue`);
      await expect(panel(page).getByRole("button", { name: number })).toHaveCount(0);
      expect(await asked(page)).toEqual([]);
      expect(problems).toEqual([]);
    });

    test("a quick-edit form submits through the app's real update action and the agent receives the submit as an event", async ({ page }) => {
      await openApp(page, `${base}/invoices`);
      await approve(page, true);
      await page.evaluate(() => {
        window.__pushed = [];
        window.agentUI!.onEvent((event) => window.__pushed.push(event));
      });
      const first = value<{ id: string; number: string; amount: number }>(
        await run(page, `const [invoice] = await data("invoices"); return { id: invoice.id, number: invoice.number, amount: invoice.amount }`),
      );
      const view = await render(page, `${QUICK_EDIT}\nfunction View() { return <QuickEdit id=${JSON.stringify(first.id)} number=${JSON.stringify(first.number)} amount={${first.amount}} />; }`, "Quick edit");
      expect(view.shown.text).toContain(first.number);

      const waiting = page.evaluate(() => window.agentUI!.wait_event({ timeout: 20 }));
      await panel(page).getByLabel("New amount").fill("4321");
      await panel(page).getByRole("button", { name: "Save amount" }).click();
      await expect(panel(page).locator("[data-probe=saved]")).toHaveText("saved 4321");
      const row = page.getByRole("row").filter({ hasText: first.number });
      await expect(row).toContainText("$4,321.00");

      const received = await waiting;
      expect(received.events).toEqual([expect.objectContaining({ view: view.id, title: "Quick edit", name: "saved", data: { id: first.id, amount: 4321 } })]);
      expect(await page.evaluate(() => window.__pushed)).toEqual(received.events);
      expect(await asked(page)).toEqual([]);
      const empty = await page.evaluate(() => window.agentUI!.wait_event({ timeout: 0 }));
      expect(empty.events).toEqual([]);
    });

    test("a script totals a column over 1,000 rows in the page and returns one number in under 500 characters", async ({ page }) => {
      await openApp(page, `${base}/transactions`);
      const answer = await run(page, `const rows = await data("transactions");\nlet total = 0;\nfor (const row of rows) total += row.amount;\nreturn { rows: rows.length, total: Math.round(total * 100) / 100 };`);
      expect(value(answer)).toEqual({ rows: 1000, total: TRANSACTIONS_TOTAL });
      const returned = JSON.stringify(answer);
      console.log(`returned ${returned.length} characters: ${returned}`);
      expect(returned.length).toBeLessThan(500);
    });

    test("the agent updates a rendered view's props and it changes in place, keeping its local state", async ({ page }) => {
      await openApp(page, `${base}/`);
      const view = await render(page, COUNTER, "Counter");
      const button = panel(page).getByRole("button", { name: /Clicked/ });
      await button.click();
      await button.click();
      await expect(button).toHaveText("Clicked 2");
      await panel(page).locator("[data-probe=label]").evaluate((element) => ((element as unknown as { __kept: boolean }).__kept = true));

      const updated = value<{ shown: { text: string } }>(await run(page, `return await update(${JSON.stringify(view.id)}, { label: "changed" })`));
      expect(updated.shown.text).toContain("changed");
      const label = panel(page).locator("[data-probe=label]");
      await expect(label).toHaveText("changed");
      expect(await label.evaluate((element) => (element as unknown as { __kept?: boolean }).__kept)).toBe(true);
      await expect(button).toHaveText("Clicked 2");

      const wrong = await run(page, `return await update("view-99", { label: "x" })`);
      expect(wrong.ok).toBe(false);
      expect(wrong.error!.message).toContain('There is no view with id "view-99"');
    });

    test("raw network fails cleanly in a view; fetch and the app's storage ask the person by default; the view's own storage survives a reload", async ({ page }) => {
      await openApp(page, `${base}/`);
      const raw = await run(page, `return await render("function Raw() { const socket = new WebSocket('ws://localhost:1'); return <Text>{String(socket)}</Text>; }", { title: "Raw" })`);
      expect(raw.ok).toBe(false);
      expect(raw.error!.message).toMatch(/'WebSocket' is not defined/);
      const xhr = await run(page, `return await render("function Raw() { return <Text>{typeof XMLHttpRequest + ' ' + typeof navigator + ' ' + typeof localStorage}</Text>; }", { title: "Raw" })`);
      expect(value<{ shown: { text: string } }>(xhr).shown.text).toBe("undefined undefined undefined");
      await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();

      await render(page, NETWORK, "Network");
      await panel(page).getByRole("button", { name: "Fetch" }).click();
      await expect(panel(page).locator("[data-probe=network]")).toHaveText(/refused: network is off for this view: needs a person/);

      await approve(page, false);
      await panel(page).getByRole("button", { name: "Store" }).click();
      await expect(panel(page).locator("[data-probe=storage]")).toHaveText("refused: storage is off for this view: the person said no");
      await page.evaluate(() => (window.__answer = true));
      await panel(page).getByRole("button", { name: "Fetch" }).click();
      await expect(panel(page).locator("[data-probe=network]")).toHaveText("status 200");
      expect(await asked(page)).toEqual([
        expect.objectContaining({ do: "power", target: "storage", source: "view", confirm: expect.stringContaining('The assistant\'s view "Network" asks to read and write the app\'s own storage') }),
        expect.objectContaining({ do: "power", target: "network", source: "view", value: expect.stringMatching(/^GET http:\/\/localhost:\d+\/$/) }),
      ]);
      await panel(page).getByRole("button", { name: "Fetch" }).click();
      expect((await asked(page)).length).toBe(2);

      await panel(page).getByRole("button", { name: "Keep", exact: true }).click();
      await panel(page).getByRole("button", { name: "Keep", exact: true }).click();
      await expect(panel(page).locator("[data-probe=kept]")).toHaveText("2");
      await openApp(page, `${base}/`);
      await render(page, NETWORK, "Network");
      await expect(panel(page).locator("[data-probe=kept]")).toHaveText("2");
      await page.evaluate(() => localStorage.removeItem("agent-ui:view:Network"));
    });

    test("a confirm-marked action reached from a rendered button asks the person with the app's sentence", async ({ page }) => {
      await openApp(page, `${base}/invoices`);
      const target = value<{ id: string; number: string }>(await run(page, `const [invoice] = await data("invoices"); return { id: invoice.id, number: invoice.number }`));
      await openApp(page, `${base}/invoices/${target.id}`);
      await page.evaluate((sentence) => document.querySelector("main")!.setAttribute("data-agent-confirm", sentence), CONFIRM);
      const screen = await page.evaluate(() => window.agentUI!.see_screen());
      expect(screen.actions).toContain(`deleteInvoice(id: string) needs a person: ${CONFIRM}`);

      const source = `function Remove() {\n  const [message, setMessage] = useState("");\n  return <Stack><Button color="red" onClick={() => act("deleteInvoice", ${JSON.stringify(target.id)}).then(() => setMessage("deleted"), (error) => setMessage(error.message))}>Remove it</Button><Text data-probe="message">{message}</Text></Stack>;\n}`;
      await render(page, source, "Clean up");
      await panel(page).getByRole("button", { name: "Remove it" }).click();
      await expect(panel(page).locator("[data-probe=message]")).toHaveText(`deleteInvoice did not run: needs a person: ${CONFIRM} Ask the person to do this step`);

      await approve(page, false);
      await panel(page).getByRole("button", { name: "Remove it" }).click();
      await expect(panel(page).locator("[data-probe=message]")).toHaveText("deleteInvoice did not run: the person said no");
      expect(await asked(page)).toEqual([expect.objectContaining({ tool: "view", source: "view-user", do: "call", target: "deleteInvoice", confirm: CONFIRM })]);
      await expect(page.getByRole("heading", { level: 1, name: target.number })).toBeVisible();

      const scripted = await run(page, `await act("deleteInvoice", ${JSON.stringify(target.id)})`);
      expect(scripted.ok).toBe(false);
      expect((await asked(page))[1]).toMatchObject({ tool: "run", do: "call", target: "deleteInvoice", confirm: CONFIRM });

      await page.evaluate(() => (window.__answer = true));
      await panel(page).getByRole("button", { name: "Remove it" }).click();
      await expect(panel(page).locator("[data-probe=message]")).toHaveText("deleted");
      await expect(page.getByText(`Invoice ${target.id} not found`).or(page.getByText(/not found|doesn't exist|no longer/i)).first()).toBeVisible();
    });

    test("secret and hidden marks hold for data: no secret in a sample, a script result or a view, and hidden regions give nothing", async ({ page }) => {
      await openApp(page, `${base}/settings/profile`);
      await page.getByRole("textbox", { name: "Password" }).fill("hunter2-secret");
      await page.getByRole("button", { name: /save/i }).click();
      await page.waitForTimeout(600);
      const profile = value<Record<string, unknown>>(await run(page, `return await data("profile")`));
      expect(profile).toMatchObject({ password: "[redacted]", cardNumber: "[redacted]", name: "Maya Chen" });
      const screen = JSON.stringify(await page.evaluate(() => window.agentUI!.see_screen()));
      expect(screen).not.toContain("hunter2-secret");
      expect(screen).not.toMatch(/4242 ?4242/);
      const view = await render(page, `function Card() { const profile = useProfile(); return <Text>{profile.name} {profile.cardNumber} {profile.password}</Text>; }`, "Card");
      expect(view.shown.text).toBe("Maya Chen [redacted] [redacted]");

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

test.describe("owner switches", () => {
  const servers: ViteDevServer[] = [];

  test.afterAll(async () => {
    for (const server of servers) await server.close();
  });

  for (const [index, powers] of [
    { network: "allow", storage: "forbid" },
    { network: "forbid", storage: "allow" },
  ].entries()) {
    test(`network ${powers.network}, storage ${powers.storage}: allowed works without asking, forbidden is refused without asking`, async ({ page }) => {
      mkdirSync(POWERS_CACHE, { recursive: true });
      const server = await createServer({
        root: DEMO,
        configFile: false,
        logLevel: "warn",
        cacheDir: `${POWERS_CACHE}/${index}`,
        plugins: [react(), agentUI({ powers: powers as never })],
        server: { port: POWERS_PORT + index, strictPort: true },
      });
      servers.push(server);
      await server.listen();
      await openApp(page, `http://localhost:${POWERS_PORT + index}/`);
      await approve(page, true);
      await render(page, NETWORK, "Network");
      await panel(page).getByRole("button", { name: "Fetch" }).click();
      await panel(page).getByRole("button", { name: "Store" }).click();
      const network = panel(page).locator("[data-probe=network]");
      const storage = panel(page).locator("[data-probe=storage]");
      if (powers.network === "allow") {
        await expect(network).toHaveText("status 200");
        await expect(storage).toHaveText("refused: storage is off for this view: the app does not let rendered views read and write the app's own storage");
      } else {
        await expect(network).toHaveText("refused: network is off for this view: the app does not let rendered views reach the network");
        await expect(storage).toHaveText("written");
      }
      expect(await asked(page)).toEqual([]);
    });
  }
});
