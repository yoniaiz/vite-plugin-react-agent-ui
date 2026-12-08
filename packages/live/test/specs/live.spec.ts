import { expect, test, type Page } from "@playwright/test";
import { seedProfile, seedTransactions } from "../../../../apps/demo/src/data/seed.ts";
import type { Live, LiveChange } from "../../src/types.ts";

declare global {
  interface Window {
    __live: Live;
    __changes: LiveChange[];
  }
}

const SECRET_PASSWORD = "Tr0ub4dor-and-3-horses";
const CARD = seedProfile().cardNumber;

async function open(page: Page, path: string, screen: string) {
  await page.goto(path);
  await page.waitForFunction((name) => window.__live?.mounted().some((item) => item.name === name), screen);
}

test("invoices list data appears as shape plus a small sample", async ({ page }) => {
  await open(page, "/invoices", "InvoicesScreen");

  const mounted = await page.evaluate(() => window.__live.mounted());
  const screen = mounted.find((item) => item.name === "InvoicesScreen")!;
  expect(screen).toMatchObject({ screen: true, parent: "AppLayout", file: "src/screens/Invoices.tsx" });
  expect(screen.data).toEqual(expect.arrayContaining(["InvoicesScreen.useInvoices", "InvoicesScreen.useSelectedInvoiceId"]));
  expect(screen.callbacks).toContain("useOpenInvoice");
  expect(mounted.map((item) => item.name)).not.toContain("SectionCard");
  expect(mounted.map((item) => item.name)).not.toContain("StatusBadge");

  const summaries = await page.evaluate(() => window.__live.data("invoices"));
  const invoices = summaries.find((item) => item.id === "InvoicesScreen.useInvoices")!;
  expect(invoices.count).toBe(40);
  expect(invoices.from).toBe("hook useInvoices(undefined)");
  expect(invoices.shape).toMatch(/^array\(40\) of \{ id: string, number: string, customerId: string, amount: number/);
  expect(invoices.sample).toHaveLength(3);
  const firstRow = await page.getByRole("row").nth(1).getByRole("link").textContent();
  expect((invoices.sample as { number: string }[])[0].number).toBe(firstRow);
  expect(JSON.stringify(invoices).length).toBeLessThan(1500);

  const callbacks = await page.evaluate(() =>
    window.__live.callbacks("InvoicesScreen").map(({ name, from, consequential }) => ({ name, from, consequential })),
  );
  expect(callbacks).toContainEqual({ name: "useOpenInvoice", from: "hook", consequential: true });

  await page.evaluate(() => {
    window.__changes = [];
    window.__live.subscribe("invoices", (change) => window.__changes.push(change));
  });
  await page.getByRole("radiogroup").getByText("Overdue").click();
  await expect.poll(() => page.evaluate(() => window.__changes.flatMap((c) => c.changed))).toContain("InvoicesScreen");
  const overdue = await page.evaluate(() => window.__live.data("overdue invoices")[0]);
  expect(overdue.from).toBe('hook useInvoices("overdue")');
  expect(overdue.count).toBeGreaterThan(0);
  expect(overdue.count).toBeLessThan(40);
});

test("overview puts the screen's own data and actions first, keeps a few and counts the rest", async ({ page }) => {
  await open(page, "/invoices", "InvoicesScreen");
  const all = await page.evaluate(() => window.__live.actions().length);
  const first = await page.evaluate(() => {
    const { data, moreData, actions, moreActions } = window.__live.overview({ data: 2, actions: 3 });
    return { data: data.map((item) => item.id), moreData, actions: actions.map((item) => item.name), moreActions };
  });
  expect(first.data).toHaveLength(2);
  expect(first.data[0]).toBe("InvoicesScreen.useInvoices");
  expect(first.moreData).toBeGreaterThan(0);
  expect(first.actions).toHaveLength(3);
  expect(first.moreActions).toBe(all - 3);

  const matching = await page.evaluate(() => window.__live.overview({ words: "invoice", data: 0 }).actions.map((item) => item.name));
  expect(matching).toEqual(expect.arrayContaining(["updateInvoice", "selectInvoice", "deleteInvoice"]));
  expect(matching.every((name) => /invoice/i.test(name))).toBe(true);
});

test("a total over all 1,000 transactions is computed in the page and returns one short answer", async ({ page }) => {
  await open(page, "/transactions", "TransactionsScreen");
  await expect(page.getByText("Page 1 of 40")).toBeVisible();

  const answer = await page.evaluate(() => {
    const rows = window.__live.read("transactions") as { amount: number }[];
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    return JSON.stringify({ rows: rows.length, total: Math.round(total * 100) / 100 });
  });

  const expected = Math.round(seedTransactions().reduce((sum, row) => sum + row.amount, 0) * 100) / 100;
  expect(JSON.parse(answer)).toEqual({ rows: 1000, total: expected });
  expect(answer.length).toBeLessThan(500);
  console.log(`returned ${answer.length} characters: ${answer}`);

  const summary = await page.evaluate(() => window.__live.data("transactions"));
  expect(summary).toHaveLength(1);
  expect(summary[0].count).toBe(1000);
  expect(JSON.stringify(summary).length).toBeLessThan(1500);
});

test("an array kept at module level and passed to a package's component is one data entry, found by either name", async ({ page }) => {
  await open(page, "/transactions", "TransactionsScreen");
  const entries = await page.evaluate(() => window.__live.data().filter((entry) => entry.count === 5));
  expect(entries.map((entry) => [entry.id, entry.from])).toEqual([
    ["TransactionsScreen.KIND_OPTIONS", "module KIND_OPTIONS in src/screens/Transactions.tsx, passed as prop data of Select from @mantine/core"],
  ]);
  const viaProp = await page.evaluate(() => window.__live.data("select data").map((entry) => entry.id));
  expect(viaProp).toEqual(["TransactionsScreen.KIND_OPTIONS"]);
});

test("secret values never appear: password and card fields, and a secret mark", async ({ page }) => {
  await open(page, "/settings/profile", "ProfileSettings");
  await page.getByLabel("Password", { exact: true }).fill(SECRET_PASSWORD);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible();

  const dump = await page.evaluate(() => {
    const live = window.__live;
    return JSON.stringify({ mounted: live.mounted(), data: live.data(), profile: live.read("profile"), words: live.data("profile password card") });
  });
  expect(dump).toContain("AppLayout.useProfile");
  expect(dump).not.toContain(SECRET_PASSWORD);
  expect(dump).not.toContain(CARD);
  expect(dump).not.toContain(CARD.replace(/\s/g, ""));
  const profile = await page.evaluate(() => window.__live.read("profile"));
  expect(profile).toMatchObject({ name: seedProfile().name, password: "[redacted]", cardNumber: "[redacted]" });

  await open(page, "/invoices", "InvoicesScreen");
  const number = (await page.getByRole("row").nth(1).getByRole("link").textContent())!;
  await page.evaluate(() => document.querySelector("main")!.setAttribute("data-agent-secret", ""));
  const marked = await page.evaluate(() =>
    JSON.stringify({ data: window.__live.data("invoices"), read: window.__live.read("InvoicesScreen.useInvoices") }),
  );
  expect(marked).not.toContain(number);
  expect(marked).toContain("inside a secret mark");
  const read = JSON.parse(marked).read as Record<string, unknown>[];
  expect(read).toHaveLength(40);
  expect(Object.values(read[0]).every((value) => value === "[redacted]")).toBe(true);
});

test("a hidden region contributes nothing", async ({ page }) => {
  await open(page, "/invoices", "InvoicesScreen");
  await page.evaluate(() => document.querySelector("main")!.setAttribute("data-agent-hidden", ""));

  const result = await page.evaluate(() => {
    const live = window.__live;
    let error = "";
    try {
      live.read("invoices");
    } catch (caught) {
      error = (caught as Error).message;
    }
    return {
      mounted: live.mounted().map((item) => item.name),
      data: live.data().map((item) => item.id),
      callbacks: live.callbacks("InvoicesScreen").length,
      element: live.element("InvoicesScreen") === null,
      error,
    };
  });
  expect(result.mounted).toEqual(["AppLayout"]);
  expect(result.data.every((id) => id.startsWith("AppLayout."))).toBe(true);
  expect(result.callbacks).toBe(0);
  expect(result.element).toBe(true);
  expect(result.error).toContain("no data on the page matches");
});

test("mount and unmount are tracked across navigation", async ({ page }) => {
  await open(page, "/invoices", "InvoicesScreen");
  await page.evaluate(() => {
    window.__changes = [];
    window.__live.subscribe((change) => window.__changes.push(change));
  });

  await page.getByRole("link", { name: "Transactions" }).click();
  await page.waitForFunction(() => window.__live.mounted().some((item) => item.name === "TransactionsScreen"));
  const after = await page.evaluate(() => ({
    mounted: window.__live.mounted().map((item) => item.name),
    changes: window.__changes,
    anchor: window.__live.element("TransactionsScreen")?.closest("main") !== null,
  }));
  expect(after.mounted).toContain("TransactionsScreen");
  expect(after.mounted).not.toContain("InvoicesScreen");
  expect(after.changes.flatMap((change) => change.unmounted)).toContain("InvoicesScreen");
  expect(after.changes.flatMap((change) => change.mounted)).toContain("TransactionsScreen");
  expect(after.anchor).toBe(true);

  await page.getByRole("link", { name: "Dashboard" }).click();
  await page.waitForFunction(() => window.__live.mounted().some((item) => item.name === "DashboardScreen"));
  const dashboard = await page.evaluate(() => window.__live.mounted().map((item) => item.name));
  expect(dashboard).not.toContain("TransactionsScreen");
  expect(dashboard).toContain("AppLayout");
});

test("the instrumented app logs no errors or warnings on any screen", async ({ page }) => {
  const messages: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") messages.push(message.text());
  });
  page.on("pageerror", (error) => messages.push(error.message));

  for (const [path, screen] of [
    ["/", "DashboardScreen"],
    ["/invoices", "InvoicesScreen"],
    ["/invoices/1001", "InvoiceForm"],
    ["/transactions", "TransactionsScreen"],
    ["/customers", "CustomersScreen"],
    ["/customers/new", "NewCustomerScreen"],
    ["/settings/profile", "ProfileSettings"],
    ["/settings/notifications", "NotificationSettings"],
    ["/settings/team", "TeamSettings"],
    ["/support", "SupportChatScreen"],
  ]) {
    await open(page, path, screen);
  }
  const detail = await page.evaluate(() => window.__live.mounted().map((item) => item.name));
  expect(detail).toContain("SupportChatScreen");
  expect(messages).toEqual([]);
});
