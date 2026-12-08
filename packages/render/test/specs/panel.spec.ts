import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import type { RenderResult, ViewInput } from "../../src/index.ts";

const SCREENSHOT = fileURLToPath(new URL("../../../../apps/demo/screenshots/side-panel.png", import.meta.url));
const BRAND = "rgb(65, 85, 240)";

const SUMMARY = `
function InvoiceRow({ number, customer, status }) {
  return (
    <Table.Tr>
      <Table.Td>{number}</Table.Td>
      <Table.Td>{customer}</Table.Td>
      <Table.Td><StatusBadge status={status} /></Table.Td>
    </Table.Tr>
  );
}

function NeedsAttention() {
  const rows = [
    { number: "INV-1011", customer: "Ember Coffee Co.", status: "overdue" },
    { number: "INV-1009", customer: "Saltwind Media", status: "overdue" },
    { number: "INV-1014", customer: "Copperleaf Studio", status: "open" },
  ];
  return (
    <SectionCard title="Needs attention" description="Invoices to chase this week">
      <SimpleGrid cols={2}>
        <div>
          <Text size="xs" c="dimmed">Overdue</Text>
          <Text fw={700} size="lg">$123,800.00</Text>
        </div>
        <div>
          <Text size="xs" c="dimmed">Open</Text>
          <Text fw={700} size="lg">$46,950.00</Text>
        </div>
      </SimpleGrid>
      <Table>
        <Table.Tbody>
          {rows.map((row) => <InvoiceRow key={row.number} {...row} />)}
        </Table.Tbody>
      </Table>
      <Group justify="flex-end">
        <Button size="xs">Send reminders</Button>
      </Group>
    </SectionCard>
  );
}`;

const PROBE = `
function Probe() {
  const theme = useMantineTheme();
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <Stack>
      <Text data-probe="theme">{theme.primaryColor}</Text>
      <Text data-probe="path">{location.pathname}</Text>
      <Button onClick={() => navigate("/customers")}>Go to customers</Button>
    </Stack>
  );
}`;

declare global {
  interface Window {
    __violations: string[];
  }
}

let consoleProblems: string[] = [];

test.beforeEach(async ({ page }) => {
  consoleProblems = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") consoleProblems.push(message.text());
  });
  await page.addInitScript(() => {
    window.__violations = [];
    document.addEventListener("securitypolicyviolation", (event) => window.__violations.push(`${event.violatedDirective} ${event.blockedURI}`));
  });
  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.__render));
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

function render(page: Page, view: Omit<ViewInput, "beside">) {
  return page.evaluate((input) => window.__render.render(input), view);
}

function panel(page: Page) {
  return page.getByRole("complementary", { name: "Assistant panel" });
}

function ok(result: RenderResult) {
  if (!("shown" in result)) throw new Error(`expected a shown view, got ${JSON.stringify(result)}`);
  return result;
}

test("a summary card of the demo's own components renders in the panel, in the app's style, without changing the page", async ({ page }) => {
  const before = await page.locator(".app-page").boundingBox();
  const result = ok(await render(page, { title: "Overdue summary", source: SUMMARY }));

  expect(result.layout).toMatchObject({ empty: false, overflows: false });
  expect(result.shown).toMatchObject({ surface: "panel", title: "Overdue summary", tabs: ["Overdue summary"] });
  expect(result.shown.text).toContain("Needs attention");
  expect(result.shown.text).toContain("Copperleaf Studio");

  const side = panel(page);
  await expect(side).toBeVisible();
  await expect(side.getByText("Made by the assistant")).toBeVisible();
  await expect(side.getByRole("heading", { name: "Overdue summary" })).toBeVisible();
  await expect(side.getByRole("button", { name: "Send reminders" })).toBeVisible();
  await expect(side.getByText("Overdue", { exact: true }).first()).toBeVisible();
  await expect(side.locator(".app-card")).toHaveCount(1);

  const style = await side.evaluate((element) => {
    const mark = element.querySelector(".aui-mark")!;
    const button = [...element.querySelectorAll("button")].find((b) => b.textContent?.includes("Send reminders"))!;
    return {
      mark: getComputedStyle(mark).color,
      button: getComputedStyle(button).backgroundColor,
      font: getComputedStyle(element).fontFamily,
      background: getComputedStyle(element).backgroundColor,
      radius: getComputedStyle(element).getPropertyValue("--aui-radius").trim(),
      text: getComputedStyle(element).color,
    };
  });
  const body = await page.evaluate(() => ({ background: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color }));
  expect(style.mark).toBe(BRAND);
  expect(style.button).toBe(BRAND);
  expect(style.font).toContain("Inter");
  expect(style.background).toBe(body.background);
  expect(style.text).toBe(body.color);
  expect(style.radius).toBe("12px");

  expect(await page.locator(".app-page").boundingBox()).toEqual(before);
  expect(consoleProblems).toEqual([]);
  if (test.info().project.name === "dev") await page.screenshot({ path: SCREENSHOT });
});

test("each class of mistake comes back as a message and nothing renders", async ({ page }) => {
  const results = await page.evaluate(async () => {
    const r = window.__render;
    return {
      unknown: await r.render({ title: "x", source: `<SectionCrad title="A"><Text>a</Text></SectionCrad>` }),
      prop: await r.render({ title: "x", source: `<Text colour="red">a</Text>` }),
      value: await r.render({ title: "x", source: `<StatusBadge status="late" />` }),
      missing: await r.render({ title: "x", source: `<SectionCard><Text>a</Text></SectionCard>` }),
      syntax: await r.render({ title: "x", source: `<Text>a</Txt>` }),
      views: r.views().length,
    };
  });
  const first = (result: RenderResult) => ("errors" in result ? result.errors[0] : undefined);
  expect(first(results.unknown)).toMatchObject({ kind: "unknown-component", line: 1 });
  expect(first(results.unknown)?.message).toContain("Nearest in this app: SectionCard");
  expect(first(results.prop)).toMatchObject({ kind: "unknown-prop", prop: "colour" });
  expect(first(results.value)?.message).toContain(`Allowed values: "paid", "open", "overdue"`);
  expect(first(results.missing)).toMatchObject({ kind: "missing-prop", prop: "title" });
  expect(first(results.syntax)?.kind).toBe("syntax");
  expect(results.views).toBe(0);
  await expect(panel(page)).toHaveCount(0);
});

test("a component that throws shows the error state, the agent gets the message, the app keeps working, and the view can be replaced", async ({ page }) => {
  const result = await render(page, {
    title: "Totals",
    source: `function Totals() {\n  const total = undefined;\n  return <Text>{total.toFixed(2)}</Text>;\n}`,
  });
  if (!("errors" in result)) throw new Error("expected errors");
  expect(result.id).toBe("view-1");
  expect(result.errors[0].kind).toBe("threw");
  expect(result.errors[0].message).toMatch(/TypeError: cannot read property 'toFixed' of undefined/);
  expect(result.errors[0]).toMatchObject({ line: 3, component: "Totals" });

  const side = panel(page);
  await expect(side.getByText("This view couldn’t be shown.")).toBeVisible();
  await expect(side.getByText("Made by the assistant")).toBeVisible();

  await page.getByRole("navigation").getByRole("link", { name: "Invoices" }).click();
  await expect(page).toHaveURL(/\/invoices$/);
  await expect(page.getByRole("heading", { name: "Invoices", level: 1 })).toBeVisible();

  const fixed = ok(
    await page.evaluate(() =>
      window.__render.replace("view-1", { title: "Totals", source: `function Totals() {\n  const total = 0;\n  return <Text>{total.toFixed(2)}</Text>;\n}` }),
    ),
  );
  expect(fixed.id).toBe("view-1");
  expect(fixed.shown.text).toBe("0.00");
  await expect(side.getByText("This view couldn’t be shown.")).toHaveCount(0);
  await expect(side.getByText("0.00")).toBeVisible();
});

test("an empty view and an overflowing view are reported as such", async ({ page }) => {
  const empty = ok(await render(page, { title: "Empty", source: `<Stack></Stack>` }));
  expect(empty.layout.empty).toBe(true);
  expect(empty.layout.overflows).toBe(false);

  const wide = ok(
    await render(page, {
      title: "Wide",
      source: `<Table>
  <Table.Tbody>
    <Table.Tr>
      {["Invoice", "Customer", "Issued", "Due", "Amount", "Status", "Owner", "Notes"].map((name) => (
        <Table.Td key={name} style={{ whiteSpace: "nowrap", minWidth: 120 }}>{name}</Table.Td>
      ))}
    </Table.Tr>
  </Table.Tbody>
</Table>`,
    }),
  );
  expect(wide.layout.empty).toBe(false);
  expect(wide.layout.overflows).toBe(true);
  expect(wide.layout.overflow!.by).toBeGreaterThan(400);
  expect(wide.layout.overflow!.element).toMatch(/^<(table|td|tbody|tr)/);
});

test("a second view is a second tab, undo removes, close hides, and a modal is the same frame", async ({ page }) => {
  const first = ok(await render(page, { title: "First", source: `<Text>One</Text>\n<Text>Uno</Text>` }));
  expect(first.shown.text).toBe("One Uno");
  ok(await render(page, { title: "Second", source: `<Text>Two</Text>` }));
  const side = panel(page);
  const tabs = side.getByRole("tab");
  await expect(tabs).toHaveText(["First", "Second"]);
  await expect(side.getByRole("tab", { name: "Second" })).toHaveAttribute("aria-selected", "true");
  await side.getByRole("tab", { name: "First" }).click();
  await expect(side.getByText("One")).toBeVisible();
  await expect(side.getByText("Two")).toBeHidden();
  await side.getByRole("tab", { name: "Second" }).click();

  await side.getByRole("button", { name: /Undo the assistant's last change to Second/ }).click();
  await expect(side.getByRole("tab")).toHaveCount(0);
  await expect(side.getByText("One")).toBeVisible();
  expect(await page.evaluate(() => window.__render.views().map((view) => view.title))).toEqual(["First"]);

  await side.getByRole("button", { name: "Close assistant panel" }).click();
  await expect(side).toBeHidden();
  expect(await page.evaluate(() => window.__closed)).toEqual([{ surface: "panel", views: ["view-1"], by: "user" }]);
  expect(await page.evaluate(() => window.__render.views().length)).toBe(1);
  await page.evaluate(() => window.__render.open());
  await expect(side.getByText("One")).toBeVisible();

  expect(await page.evaluate(() => window.__render.undo())).toEqual({ undone: "render", id: "view-1" });
  await expect(panel(page)).toHaveCount(0);

  ok(await render(page, { title: "Confirm plan", source: `<Text>Look at this first</Text>`, surface: "modal" }));
  const dialog = page.getByRole("dialog", { name: "Confirm plan" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Made by the assistant")).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Undo/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("rendered UI reads the app's theme and navigates with the app's router", async ({ page }) => {
  ok(await render(page, { title: "Probe", source: PROBE }));
  const side = panel(page);
  await expect(side.locator("[data-probe=theme]")).toHaveText("brand");
  await expect(side.locator("[data-probe=path]")).toHaveText("/");
  const button = side.getByRole("button", { name: "Go to customers" });
  expect(await button.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(BRAND);

  await button.click();
  await expect(page).toHaveURL(/\/customers$/);
  await expect(page.getByRole("heading", { name: "Customers", level: 1 })).toBeVisible();
  await expect(side.locator("[data-probe=path]")).toHaveText("/customers");
});

test("the strict content security policy is in force and nothing is blocked", async ({ page }) => {
  const response = await page.request.get("/");
  const policy = response.headers()["content-security-policy"];
  if (test.info().project.name === "prod-csp") {
    expect(policy).toContain("script-src 'self'");
    const inline = await page.evaluate(async () => {
      const script = document.createElement("script");
      script.textContent = "window.__inlineRan = true";
      document.head.append(script);
      await new Promise((resolve) => setTimeout(resolve, 50));
      return { ran: (window as { __inlineRan?: boolean }).__inlineRan ?? false, violations: window.__violations.splice(0) };
    });
    expect(inline).toEqual({ ran: false, violations: ["script-src-elem inline"] });
  }
  const result = ok(await render(page, { title: "Counter", source: `function Counter() {\n  const [count, setCount] = useState(0);\n  return <Button onClick={() => setCount(count + 1)}>Clicked {count}</Button>;\n}` }));
  expect(result.shown.text).toBe("Clicked 0");
  await panel(page).getByRole("button", { name: "Clicked 0" }).click();
  await expect(panel(page).getByRole("button", { name: "Clicked 1" })).toBeVisible();
  expect(await page.evaluate(() => window.__violations.filter((v) => v.startsWith("script-src")))).toEqual([]);
});
