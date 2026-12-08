import { expect, test, type Page } from "@playwright/test";

type Entry = { kind: string; element: string; near?: string; at?: string; fix: string; count?: number };
type Report = { screen: string; entries: Entry[] };

const MODULE = "/@id/__x00__virtual:agent-ui/readiness";
const SCREENS = [
  { path: "/", heading: "Dashboard" },
  { path: "/invoices", heading: "Invoices" },
  { path: "/invoices/1001", heading: "INV-1001" },
  { path: "/transactions", heading: "Transactions" },
  { path: "/customers", heading: "Customers" },
  { path: "/customers/new", heading: "New customer" },
  { path: "/settings/profile", heading: "Settings" },
  { path: "/settings/notifications", heading: "Settings" },
  { path: "/settings/team", heading: "Settings" },
  { path: "/support", heading: "Support" },
];

const report = (page: Page) =>
  page.evaluate(async (url) => ((await import(url)) as { default: { report(): Promise<Report> } }).default.report(), MODULE);

test("the demo's screens are nearly clean for agents and screen readers", async ({ page }) => {
  const found: Record<string, Entry[]> = {};
  for (const screen of SCREENS) {
    await page.goto(screen.path);
    await expect(page.getByRole("heading", { level: 1, name: screen.heading })).toBeVisible();
    await page.waitForLoadState("networkidle");
    found[screen.path] = (await report(page)).entries;
  }
  console.log(JSON.stringify(found, null, 2));
  const all = Object.values(found).flat();
  expect(all.length).toBeLessThanOrEqual(3);
});
