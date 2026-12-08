import { expect, test } from "@playwright/test";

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

for (const screen of SCREENS) {
  test(`${screen.path} shows its heading`, async ({ page }) => {
    await page.goto(screen.path);
    await expect(page.getByRole("heading", { level: 1, name: screen.heading })).toBeVisible();
  });
}

test("the sidebar reaches every top-level screen", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation");

  for (const label of ["Invoices", "Transactions", "Customers", "Support", "Settings", "Dashboard"]) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
  }
});

test("editing an invoice saves through the app and shows the change", async ({ page }) => {
  await page.goto("/invoices");
  await page.getByRole("link", { name: "INV-1003" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "INV-1003" })).toBeVisible();

  const amount = page.getByRole("textbox", { name: "Amount" });
  await amount.fill("1234.5");
  await page.getByRole("textbox", { name: "Note" }).fill("Agreed discount");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Invoice saved")).toBeVisible();

  await page.getByRole("navigation").getByRole("link", { name: "Invoices" }).click();
  const row = page.getByRole("row").filter({ hasText: "INV-1003" });
  await expect(row).toContainText("$1,234.50");
});

test("marking an overdue invoice paid removes it from the overdue list", async ({ page }) => {
  await page.goto("/invoices?status=overdue");
  const rows = page.getByRole("table").getByRole("row");
  const before = await rows.count();
  const first = rows.nth(1).getByRole("link");
  const number = (await first.textContent()) ?? "";

  await first.click();
  await page.getByRole("button", { name: "Mark as paid" }).click();
  await expect(page.getByText("Marked as paid")).toBeVisible();

  await page.getByRole("navigation").getByRole("link", { name: "Dashboard" }).click();
  await page.getByRole("link", { name: "View all" }).click();
  await expect(rows).toHaveCount(before - 1);
  await expect(page.getByRole("link", { name: number })).toHaveCount(0);
});
