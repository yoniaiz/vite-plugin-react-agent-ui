import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type {} from "vite-plugin-react-agent-ui/client";
import { expect, test, type Page } from "@playwright/test";
import { preview, type PreviewServer } from "vite";

type RunAnswer = Awaited<ReturnType<NonNullable<Window["agentUI"]>["run"]>>;
type Mode = "dev" | "prod-csp";

const DEMO = fileURLToPath(new URL("../..", import.meta.url));
const SCREENSHOT = fileURLToPath(new URL("../../screenshots/side-panel-agent.png", import.meta.url));
const STRICT_CSP = "script-src 'self'; object-src 'none'; base-uri 'self'";
const PREVIEW_PORT = 6180;
const BRAND = "rgb(65, 85, 240)";
const LAZY = /\/assets\/(render|parser|jsx|design)-[\w-]+\.js$|\/\.vite\/agent-ui\/\w+\/(render|parser|jsx|design)-[\w-]{8}\.js$/;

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
  const location = useLocation();
  const navigate = useNavigate();
  const [opened, { toggle }] = useDisclosure(false);
  return (
    <Stack>
      <Text data-probe="path">{location.pathname}</Text>
      <Text data-probe="opened">{opened ? "open" : "shut"}</Text>
      <Button variant="default" onClick={toggle}>Toggle</Button>
      <Button onClick={() => navigate("/customers")}>Go to customers</Button>
    </Stack>
  );
}`;

declare global {
  interface Window {
    __violations: string[];
  }
}

function run(page: Page, script: string): Promise<RunAnswer> {
  return page.evaluate((input) => window.agentUI!.run({ script: input }), script);
}

function panel(page: Page) {
  return page.getByRole("complementary", { name: "Assistant panel" });
}

function shown(answer: RunAnswer) {
  if (!answer.ok) throw new Error(`expected the script to succeed, got ${JSON.stringify(answer)}`);
  return answer.value as { id: string; shown: { surface: string; title: string; tabs: string[]; text: string }; layout: Record<string, unknown> & { overflow?: { by: number; element: string } } };
}

for (const mode of ["dev", "prod-csp"] as Mode[]) {
  test.describe(mode, () => {
    let server: PreviewServer | undefined;
    let base = "";
    let consoleProblems: string[] = [];
    let lazyRequests: string[] = [];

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
      consoleProblems = [];
      lazyRequests = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") consoleProblems.push(message.text());
      });
      page.on("request", (request) => {
        if (LAZY.test(new URL(request.url()).pathname)) lazyRequests.push(new URL(request.url()).pathname);
      });
      await page.addInitScript(() => {
        window.__violations = [];
        document.addEventListener("securitypolicyviolation", (event) => window.__violations.push(`${event.violatedDirective} ${event.blockedURI}`));
      });
      await page.goto(`${base}/`);
      await page.waitForFunction(() => Boolean(window.agentUI));
      await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
    });

    test("one run call renders a summary card of the demo's own components in the side panel, in the app's style", async ({ page }) => {
      const before = await page.locator(".app-page").boundingBox();
      expect(lazyRequests).toEqual([]);

      const answer = await run(page, `return await render(${JSON.stringify(SUMMARY)}, { title: "Overdue summary" })`);
      const result = shown(answer);
      expect(result.layout).toMatchObject({ empty: false, overflows: false });
      expect(result.shown).toMatchObject({ surface: "panel", title: "Overdue summary", tabs: ["Overdue summary"] });
      expect(result.shown.text).toContain("Needs attention");
      expect(result.shown.text).toContain("Copperleaf Studio");
      expect(answer.views).toEqual([expect.objectContaining({ do: "render", id: result.id, title: "Overdue summary" })]);
      expect(lazyRequests.some((request) => /render/.test(request))).toBe(true);

      const side = panel(page);
      await expect(side).toBeVisible();
      await expect(side.getByText("Made by the assistant")).toBeVisible();
      await expect(side.getByRole("heading", { name: "Overdue summary" })).toBeVisible();
      await expect(side.getByRole("button", { name: "Send reminders" })).toBeVisible();
      await expect(side.locator(".app-card")).toHaveCount(1);

      const style = await side.evaluate((element) => {
        const mark = element.querySelector(".aui-mark")!;
        const button = [...element.querySelectorAll("button")].find((b) => b.textContent?.includes("Send reminders"))!;
        return {
          mark: getComputedStyle(mark).color,
          button: getComputedStyle(button).backgroundColor,
          font: getComputedStyle(element).fontFamily,
          background: getComputedStyle(element).backgroundColor,
          text: getComputedStyle(element).color,
          radius: getComputedStyle(element).getPropertyValue("--aui-radius").trim(),
        };
      });
      const body = await page.evaluate(() => ({ background: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color }));
      expect(style).toMatchObject({ mark: BRAND, button: BRAND, background: body.background, text: body.color, radius: "12px" });
      expect(style.font).toContain("Inter");

      expect(await page.locator(".app-page").boundingBox()).toEqual(before);
      expect(consoleProblems).toEqual([]);
      if (mode === "dev") await page.screenshot({ path: SCREENSHOT });
    });

    test("each class of mistake comes back from run with its message, and nothing renders", async ({ page }) => {
      const tries = {
        unknown: `<SectionCrad title="A"><Text>a</Text></SectionCrad>`,
        prop: `<Text colour="red">a</Text>`,
        value: `<StatusBadge status="late" />`,
        missing: `<SectionCard><Text>a</Text></SectionCard>`,
      };
      const answers: Record<string, RunAnswer> = {};
      for (const [name, view] of Object.entries(tries)) answers[name] = await run(page, `await see()\nawait render(${JSON.stringify(view)}, { title: "Try" })`);

      for (const answer of Object.values(answers)) {
        expect(answer.ok).toBe(false);
        expect(answer.error?.line).toBe(2);
        expect(answer.error?.message).toMatch(/^Line 2: render "Try" failed \(lines and columns are within the view\):\n1:\d+: /);
        expect(answer.error?.message).toContain("Nothing new is shown; send the fixed view.");
      }
      const kind = (answer: RunAnswer) => (answer.views?.[0] as { errors?: { kind: string; prop?: string }[] })?.errors?.[0];
      expect(kind(answers.unknown!)).toMatchObject({ kind: "unknown-component" });
      expect(answers.unknown!.error!.message).toContain("Unknown component <SectionCrad>. Nearest in this app: SectionCard");
      expect(kind(answers.prop!)).toMatchObject({ kind: "unknown-prop", prop: "colour" });
      expect(answers.prop!.error!.message).toContain(`<Text> has no prop "colour".`);
      expect(kind(answers.value!)).toMatchObject({ kind: "value-not-allowed" });
      expect(answers.value!.error!.message).toContain(`"late" is not allowed for status. Allowed values: "paid", "open", "overdue".`);
      expect(kind(answers.missing!)).toMatchObject({ kind: "missing-prop", prop: "title" });
      expect(answers.missing!.error!.message).toContain("<SectionCard> is missing the required prop title: string.");

      const both = await run(page, `await render(${JSON.stringify(`<Stack>\n  <Text colour="red">a</Text>\n  <StatusBadge status="late" />\n</Stack>`)})`);
      expect(both.error?.message).toMatch(/\n2:\d+: <Text> has no prop "colour".*\n3:\d+: <StatusBadge status="late">/s);

      await expect(panel(page)).toHaveCount(0);
      expect(await page.locator("[data-agent-ui-view]").count()).toBe(0);
    });

    test("a component that throws shows the error state, the agent gets its message, the app keeps working, and replace fixes it", async ({ page }) => {
      const view = (value: string) => `function Totals() {\n  const total = ${value};\n  return <Text>{total.toFixed(2)}</Text>;\n}`;
      const failed = await run(page, `await render(${JSON.stringify(view("undefined"))}, { title: "Totals" })`);
      expect(failed.ok).toBe(false);
      expect(failed.error?.message).toContain("3: TypeError: cannot read property 'toFixed' of undefined (thrown while rendering <Totals>)");
      expect(failed.error?.message).toContain(`The view view-1 shows its error state in the frame; send the fixed view with replace("view-1", view).`);
      expect(failed.views?.[0]).toMatchObject({ do: "render", id: "view-1", errors: [{ kind: "threw", line: 3, component: "Totals" }] });

      const side = panel(page);
      await expect(side.getByText("This view couldn’t be shown.")).toBeVisible();
      await expect(side.getByText("Made by the assistant")).toBeVisible();

      await page.getByRole("navigation").getByRole("link", { name: "Invoices" }).click();
      await expect(page.getByRole("heading", { name: "Invoices", level: 1 })).toBeVisible();

      const fixed = shown(await run(page, `return await replace("view-1", ${JSON.stringify(view("0"))})`));
      expect(fixed).toMatchObject({ id: "view-1", shown: { title: "Totals", text: "0.00" } });
      await expect(side.getByText("This view couldn’t be shown.")).toHaveCount(0);
      await expect(side.getByText("0.00")).toBeVisible();
    });

    test("a view that renders empty and one that overflows are reported as such", async ({ page }) => {
      const wide = `<Table>
  <Table.Tbody>
    <Table.Tr>
      {["Invoice", "Customer", "Issued", "Due", "Amount", "Status", "Owner", "Notes"].map((name) => (
        <Table.Td key={name} style={{ whiteSpace: "nowrap", minWidth: 120 }}>{name}</Table.Td>
      ))}
    </Table.Tr>
  </Table.Tbody>
</Table>`;
      const answer = await run(
        page,
        `const empty = await render("<Stack></Stack>", { title: "Empty" })\nconst wide = await render(${JSON.stringify(wide)}, { title: "Wide" })\nreturn { empty: empty.layout, wide: wide.layout }`,
      );
      expect(answer.ok).toBe(true);
      const { empty, wide: wideLayout } = answer.value as { empty: { empty: boolean; overflows: boolean }; wide: { empty: boolean; overflows: boolean; overflow: { by: number; element: string } } };
      expect(empty).toMatchObject({ empty: true, overflows: false });
      expect(wideLayout).toMatchObject({ empty: false, overflows: true });
      expect(wideLayout.overflow.by).toBeGreaterThan(400);
    });

    test("a second view is a second tab, undo removes, close hides, remove and a modal work through run", async ({ page }) => {
      const answer = await run(page, `const one = await render("<Text>One</Text>", { title: "First" })\nconst two = await render("<Text>Two</Text>", { title: "Second" })\nreturn [one.id, two.id, two.shown.tabs]`);
      expect(answer.value).toEqual(["view-1", "view-2", ["First", "Second"]]);
      const side = panel(page);
      await expect(side.getByRole("tab")).toHaveText(["First", "Second"]);
      await expect(side.getByRole("tab", { name: "Second" })).toHaveAttribute("aria-selected", "true");

      await side.getByRole("button", { name: /Undo the assistant's last change to Second/ }).click();
      await expect(side.getByRole("tab")).toHaveCount(0);
      await expect(side.getByText("One")).toBeVisible();

      await side.getByRole("button", { name: "Close assistant panel" }).click();
      await expect(side).toBeHidden();

      const reopened = shown(await run(page, `return await render("<Text>Three</Text>", { title: "Third" })`));
      expect(reopened.shown.tabs).toEqual(["First", "Third"]);
      await expect(side).toBeVisible();

      const removed = await run(page, `await remove("view-1")\nawait remove("view-3")\ntry { await remove("view-9") } catch (error) { return error.message }`);
      expect(removed.value).toBe(`remove: there is no view "view-9"`);
      expect(removed.views).toEqual([
        { do: "remove", id: "view-1" },
        { do: "remove", id: "view-3" },
      ]);
      await expect(panel(page)).toHaveCount(0);

      shown(await run(page, `return await render("<Text>Look at this first</Text>", { title: "Confirm plan", surface: "modal" })`));
      const dialog = page.getByRole("dialog", { name: "Confirm plan" });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Made by the assistant")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });

    test("rendered UI reads the app's theme, uses the app's hooks and navigates with the app's router", async ({ page }) => {
      const note = await page.evaluate(() => window.agentUI!.see_design());
      expect(note).toContain("Hooks a rendered component can call as globals: React's own, and the app's");
      expect(note).toMatch(/useDisclosure.*useLocation.*useNavigate/);

      shown(await run(page, `return await render(${JSON.stringify(PROBE)}, { title: "Probe" })`));
      const side = panel(page);
      await expect(side.locator("[data-probe=path]")).toHaveText("/");
      await side.getByRole("button", { name: "Toggle" }).click();
      await expect(side.locator("[data-probe=opened]")).toHaveText("open");
      const button = side.getByRole("button", { name: "Go to customers" });
      expect(await button.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(BRAND);

      await button.click();
      await expect(page).toHaveURL(/\/customers$/);
      await expect(page.getByRole("heading", { name: "Customers", level: 1 })).toBeVisible();
      await expect(side.locator("[data-probe=path]")).toHaveText("/customers");
      expect(consoleProblems).toEqual([]);
    });

    test("the run and see_design descriptions teach rendering, and the strict policy blocks nothing", async ({ page }) => {
      const tools = await page.evaluate(() => window.agentUI!.tools.map((tool) => ({ name: tool.name, description: tool.description })));
      expect(tools.map((tool) => tool.name)).toEqual(["run", "see_screen", "find", "see_app", "see_design", "wait_event"]);
      expect(tools[0]!.description).toContain("await render(view, { title, surface })");
      expect(tools[0]!.description).toContain("read the design before rendering");
      expect(tools[4]!.description).toContain("Read it before rendering new UI with run's render");

      if (mode === "prod-csp") {
        const response = await page.request.get(`${base}/`);
        expect(response.headers()["content-security-policy"]).toBe(STRICT_CSP);
        const inline = await page.evaluate(async () => {
          const script = document.createElement("script");
          script.textContent = "window.__inlineRan = true";
          document.head.append(script);
          await new Promise((resolve) => setTimeout(resolve, 50));
          return { ran: (window as { __inlineRan?: boolean }).__inlineRan ?? false, violations: window.__violations.splice(0) };
        });
        expect(inline).toEqual({ ran: false, violations: ["script-src-elem inline"] });
      }
      const counter = `function Counter() {\n  const [count, setCount] = useState(0);\n  return <Button onClick={() => setCount(count + 1)}>Clicked {count}</Button>;\n}`;
      expect(shown(await run(page, `return await render(${JSON.stringify(counter)}, { title: "Counter" })`)).shown.text).toBe("Clicked 0");
      await panel(page).getByRole("button", { name: "Clicked 0" }).click();
      await expect(panel(page).getByRole("button", { name: "Clicked 1" })).toBeVisible();
      expect(await page.evaluate(() => window.__violations.filter((violation) => violation.startsWith("script-src")))).toEqual([]);
    });
  });
}
