import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type {} from "vite-plugin-react-agent-ui/client";
import agentUI from "vite-plugin-react-agent-ui";
import react from "@vitejs/plugin-react";
import { expect, test, type Page } from "@playwright/test";
import { createServer, preview, type PreviewServer, type ViteDevServer } from "vite";

type RunAnswer = Awaited<ReturnType<NonNullable<Window["agentUI"]>["run"]>>;
type Mode = "dev" | "prod-csp";
type Rendered = { id: string; shown: { surface: string; title: string; text: string }; layout: Record<string, unknown>; warnings?: { kind: string; message: string }[] };

const DEMO = fileURLToPath(new URL("../..", import.meta.url));
const SHOTS = fileURLToPath(new URL("../../screenshots/", import.meta.url));
const CACHE = fileURLToPath(new URL("../../../../packages/vite-plugin/node_modules/.vite-demo-surfaces", import.meta.url));
const STRICT_CSP = "script-src 'self'; object-src 'none'; base-uri 'self'";
const PREVIEW_PORT = 6340;
const IN_PLACE_PORT = 6370;
const NETWORK_PORT = 6371;
const OFF_PORT = 6372;
const BRAND = "rgb(65, 85, 240)";
const OTHER = "http://other.agent-ui.test";
const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

const FOLLOW_UPS = `
function FollowUps() {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <SectionCard title="Follow-ups" description="Picked by the assistant for this week">
      <Group justify="space-between">
        <Text size="sm" data-probe="path">{location.pathname}</Text>
        <Button onClick={() => navigate("/customers")}>Open customers</Button>
      </Group>
    </SectionCard>
  );
}`;

const INVOICE_CARD = `
<Stack gap="xs">
  <Text size="sm" fw={600}>INV-1011 · Ember Coffee Co.</Text>
  <Group justify="space-between">
    <StatusBadge status="overdue" />
    <Text size="sm" fw={700}>$4,250.00</Text>
  </Group>
  <Button size="xs">Pay now</Button>
</Stack>`;

const CARD_OPTIONS = `
<Stack gap="xs">
  <Text size="sm">You can pay by card or bank transfer.</Text>
  <Group>
    <Button size="xs">Pay by card</Button>
    <Button size="xs" variant="default">Bank details</Button>
  </Group>
</Stack>`;

const NOTE = `<Text size="sm">Revenue is up 12% on last month; the assistant can draft a note to the team.</Text>`;

const LOADS = `
<Stack>
  <img data-probe="img" src="${OTHER}/pixel.gif" alt="pixel" />
  <Avatar data-probe="avatar" src="${OTHER}/avatar.gif" name="Maya Chen" />
  <div data-probe="bg" style={{ backgroundImage: "url(${OTHER}/bg.gif)", width: 10, height: 10 }} />
  <a data-probe="out" href="${OTHER}/page">out</a>
  <a data-probe="in" href="/customers">in</a>
  <img data-probe="data" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="" />
  <div data-probe="raw" dangerouslySetInnerHTML={{ __html: '<img src="${OTHER}/raw.gif">' }} />
</Stack>`;

const IMAGE = `<img data-probe="img" src="${OTHER}/pixel.gif" alt="pixel" />`;

declare global {
  interface Window {
    __violations: string[];
  }
}

function run(page: Page, script: string): Promise<RunAnswer> {
  return page.evaluate((input) => window.agentUI!.run({ script: input }), script);
}

function value<T>(answer: RunAnswer): T {
  if (!answer.ok) throw new Error(`expected the script to succeed, got ${JSON.stringify(answer)}`);
  return answer.value as T;
}

async function render(page: Page, source: string, options: Record<string, unknown>) {
  return value<Rendered>(await run(page, `return await render(${JSON.stringify(source)}, ${JSON.stringify(options)})`));
}

async function seeScreen(page: Page) {
  return page.evaluate(() => window.agentUI!.see_screen()) as Promise<{ surfaces?: string[] }>;
}

function panel(page: Page) {
  return page.getByRole("complementary", { name: "Assistant panel" });
}

function surface(page: Page, name: string) {
  return page.locator(`[data-agent-surface="${name}"]`);
}

async function openApp(page: Page, url: string, heading: string) {
  await page.goto(url);
  await page.waitForFunction(() => Boolean(window.agentUI));
  await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
}

async function otherOrigin(page: Page) {
  const hits: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(OTHER)) hits.push(request.url());
  });
  await page.route(`${OTHER}/**`, (route) => route.fulfill({ status: 200, contentType: "image/gif", body: PIXEL }));
  return hits;
}

async function devServer(port: number, name: string, options: Parameters<typeof agentUI>[0]) {
  mkdirSync(CACHE, { recursive: true });
  const server = await createServer({
    root: DEMO,
    configFile: false,
    logLevel: "warn",
    cacheDir: `${CACHE}/${name}`,
    plugins: [react(), agentUI(options)],
    server: { port, strictPort: true },
  });
  await server.listen();
  return server;
}

for (const mode of ["dev", "prod-csp"] as Mode[]) {
  test.describe(mode, () => {
    let server: PreviewServer | undefined;
    let base = "";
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
      await page.addInitScript(() => {
        window.__violations = [];
        document.addEventListener("securitypolicyviolation", (event) => window.__violations.push(`${event.violatedDirective} ${event.blockedURI}`));
      });
    });

    test("a view rendered to a marked div appears inside it, in the app's theme, and navigates with the app's router", async ({ page }) => {
      await openApp(page, `${base}/`, "Dashboard");
      const marked = surface(page, "dashboard");
      expect(await marked.evaluate((element) => element.innerHTML)).toBe("");

      const screen = await seeScreen(page);
      expect(screen.surfaces?.[0]).toMatch(/^"panel": the side panel/);
      expect(screen.surfaces?.[1]).toMatch(/^"dashboard": in the page, \d+ × 0 px$/);
      expect(Number(/(\d+) ×/.exec(screen.surfaces![1])![1])).toBeGreaterThan(300);

      const result = await render(page, FOLLOW_UPS, { title: "Follow-ups", surface: "dashboard" });
      expect(result.shown).toMatchObject({ surface: "dashboard", title: "Follow-ups" });
      expect(result.shown.text).toContain("Picked by the assistant");
      expect(result.layout).toMatchObject({ empty: false, overflows: false });

      await expect(marked.getByText("Made by the assistant")).toBeVisible();
      await expect(marked.getByRole("heading", { name: "Follow-ups" }).first()).toBeVisible();
      await expect(marked.locator(".app-card")).toHaveCount(1);
      await expect(panel(page)).toHaveCount(0);
      expect(await marked.getByRole("button", { name: "Open customers" }).evaluate((button) => getComputedStyle(button).backgroundColor)).toBe(BRAND);
      await expect(marked.locator("[data-probe=path]")).toHaveText("/");
      if (mode === "dev") await page.screenshot({ path: `${SHOTS}surface-dashboard.png`, fullPage: true });

      await marked.getByRole("button", { name: "Open customers" }).click();
      await expect(page.getByRole("heading", { name: "Customers", level: 1 })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe("/customers");
      expect((await seeScreen(page)).surfaces).toBeUndefined();

      await run(page, 'await go("/")');
      await expect(surface(page, "dashboard").getByRole("heading", { name: "Follow-ups" }).first()).toBeVisible();
      const wrong = await run(page, `await render(${JSON.stringify(NOTE)}, { title: "Lost", surface: "dashbord" })`);
      expect(wrong.ok).toBe(false);
      expect(wrong.error?.message).toContain('There is no surface named "dashbord" on this screen. The surfaces on screen now: "panel", "modal", "dashboard".');
      expect(problems).toEqual([]);
      expect(await page.evaluate(() => window.__violations)).toEqual([]);
    });

    test("views render inside chat messages, and a message that arrives later is a new surface", async ({ page }) => {
      await openApp(page, `${base}/support`, "Support");
      expect((await seeScreen(page)).surfaces).toEqual(['"panel": the side panel over the right edge of the page (the default)', expect.stringMatching(/^"message msg_1": in the page, \d+ × 0 px$/)]);

      const first = await render(page, INVOICE_CARD, { title: "Your overdue invoice", surface: "message msg_1" });
      expect(first.shown).toMatchObject({ surface: "message msg_1" });
      const inFirst = surface(page, "message msg_1");
      await expect(inFirst.getByRole("button", { name: "Pay now" })).toBeVisible();
      await expect(inFirst.getByText("Made by the assistant")).toBeVisible();
      await expect(page.locator(".cs-message").first()).toContainText("How can I help today?");

      await page.locator(".cs-message-input__content-editor").fill("Can I pay by card?");
      await page.keyboard.press("Enter");
      await expect(page.locator(".cs-message")).toHaveCount(3);
      await expect(surface(page, "message msg_3")).toHaveCount(1);
      const listed = (await seeScreen(page)).surfaces!;
      expect(listed.slice(1).map((line) => line.split(":")[0])).toEqual(['"message msg_1"', '"message msg_2"', '"message msg_3"']);

      await render(page, CARD_OPTIONS, { title: "How to pay", surface: "message msg_3" });
      await expect(surface(page, "message msg_3").getByRole("button", { name: "Pay by card" })).toBeVisible();
      await expect(inFirst.getByRole("button", { name: "Pay now" })).toBeVisible();
      await expect(panel(page)).toHaveCount(0);
      if (mode === "dev") await page.screenshot({ path: `${SHOTS}surface-chat.png` });
      expect(problems).toEqual([]);
    });

    test("a kept view survives a reload, in the panel and in a marked div; nothing but its title and source is stored", async ({ page }) => {
      await openApp(page, `${base}/`, "Dashboard");
      await render(page, FOLLOW_UPS, { title: "Follow-ups", surface: "dashboard" });
      await surface(page, "dashboard").getByRole("button", { name: "Keep" }).click();
      const inPanel = await render(page, INVOICE_CARD, { title: "Overdue invoice" });
      await run(page, `await update(${JSON.stringify(inPanel.id)}, { extra: "not stored" })`);
      await panel(page).getByRole("button", { name: "Keep" }).click();
      await expect(panel(page).getByRole("button", { name: "Kept" })).toHaveAttribute("aria-pressed", "true");
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("agent-ui:kept") ?? "[]"));
      expect(stored).toHaveLength(2);
      expect(stored.map((entry: Record<string, unknown>) => Object.keys(entry).sort())).toEqual([
        ["key", "savedAt", "source", "surface", "title"],
        ["key", "savedAt", "source", "surface", "title"],
      ]);
      expect(stored.map((entry: { title: string; surface: string }) => [entry.title, entry.surface])).toEqual([
        ["Follow-ups", "dashboard"],
        ["Overdue invoice", "panel"],
      ]);
      expect(JSON.stringify(stored)).not.toContain("not stored");

      await page.reload();
      await expect(panel(page).getByRole("heading", { name: "Overdue invoice" })).toBeVisible();
      await expect(panel(page).getByRole("button", { name: "Pay now" })).toBeVisible();
      await expect(surface(page, "dashboard").getByRole("heading", { name: "Follow-ups" }).first()).toBeVisible();
      await expect(surface(page, "dashboard").getByRole("button", { name: "Kept" })).toBeVisible();
      if (mode === "dev") await page.screenshot({ path: `${SHOTS}surface-kept-panel.png` });

      await panel(page).getByRole("button", { name: "Kept" }).click();
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem("agent-ui:kept") ?? "[]").map((entry: { title: string }) => entry.title))).toEqual(["Follow-ups"]);
      await page.reload();
      await expect(surface(page, "dashboard").getByRole("heading", { name: "Follow-ups" }).first()).toBeVisible();
      await expect(panel(page)).toHaveCount(0);
      expect(problems).toEqual([]);
    });

    test("a view that holds a secret field's value is not kept", async ({ page }) => {
      await openApp(page, `${base}/settings/profile`, "Settings");
      await page.getByRole("textbox", { name: "Password" }).fill("hunter2-secret");
      await render(page, `<Text>Remember: hunter2-secret</Text>`, { title: "Reminder" });
      await panel(page).getByRole("button", { name: "Keep" }).click();
      await expect(page.getByText("“Reminder” was not kept: it holds a value from a secret field on this page.")).toBeVisible();
      await expect(panel(page).getByRole("button", { name: "Keep" })).toHaveAttribute("aria-pressed", "false");
      expect(await page.evaluate(() => localStorage.getItem("agent-ui:kept"))).toBeNull();
    });

    test("URLs to other origins in a rendered view are dropped before any request, and the answer says which and why", async ({ page }) => {
      const hits = await otherOrigin(page);
      await openApp(page, `${base}/`, "Dashboard");
      const result = await render(page, LOADS, { title: "Loads" });
      await page.waitForTimeout(500);
      expect(hits).toEqual([]);

      const view = panel(page);
      expect(await view.locator("[data-probe=img]").getAttribute("src")).toBeNull();
      expect(await view.locator("[data-probe=out]").getAttribute("href")).toBeNull();
      expect(await view.locator("[data-probe=in]").getAttribute("href")).toBe("/customers");
      expect(await view.locator("[data-probe=data]").getAttribute("src")).toMatch(/^data:image\/gif/);
      expect(await view.locator("[data-probe=bg]").evaluate((element) => (element as HTMLElement).style.backgroundImage)).toBe("");
      expect(await view.locator("[data-probe=raw]").innerHTML()).toBe("");
      await expect(view.locator("[data-probe=avatar] img")).toHaveCount(0);

      const warnings = (result.warnings ?? []).filter((warning) => warning.kind === "url-dropped").map((warning) => warning.message);
      const origin = new URL(page.url()).origin;
      const why = `was dropped: a rendered view may load only from the app's own origin (${origin}), data: and blob: URLs. The app owner can allow the network with agentUI({ powers: { network: "allow" } }).`;
      expect(warnings).toEqual(
        expect.arrayContaining([
          `<img src>="${OTHER}/pixel.gif" ${why}`,
          `<Avatar src>="${OTHER}/avatar.gif" ${why}`,
          `<div style.backgroundImage>="${OTHER}/bg.gif" ${why}`,
          `<a href>="${OTHER}/page" ${why}`,
          "<div dangerouslySetInnerHTML> was dropped: a rendered view can't set raw HTML; write the elements instead.",
        ]),
      );
      expect(warnings).toHaveLength(5);
    });
  });
}

test.describe("switches and flags", () => {
  const servers: ViteDevServer[] = [];

  test.afterAll(async () => {
    for (const server of servers) await server.close();
  });

  test("with the network switch pre-allowed, an image from another origin loads", async ({ page }) => {
    servers.push(await devServer(NETWORK_PORT, "network", { powers: { network: "allow" } }));
    const hits = await otherOrigin(page);
    await openApp(page, `http://localhost:${NETWORK_PORT}/`, "Dashboard");
    const result = await render(page, IMAGE, { title: "Image" });
    expect(result.warnings).toBeUndefined();
    await expect.poll(() => hits).toEqual([`${OTHER}/pixel.gif`]);
    expect(await panel(page).locator("[data-probe=img]").getAttribute("src")).toBe(`${OTHER}/pixel.gif`);
  });

  test("with the plugin off, the marked divs are ordinary empty divs and the app runs", async ({ page }) => {
    servers.push(await devServer(OFF_PORT, "off", { enabled: false }));
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    await page.goto(`http://localhost:${OFF_PORT}/`);
    await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
    expect(await surface(page, "dashboard").evaluate((element) => [element.tagName, element.innerHTML, element.getBoundingClientRect().height])).toEqual(["DIV", "", 0]);
    await page.getByRole("link", { name: "Support" }).click();
    await expect(page.getByRole("heading", { name: "Support", level: 1 })).toBeVisible();
    expect(await surface(page, "message msg_1").evaluate((element) => element.outerHTML)).toBe('<div data-agent-surface="message msg_1"></div>');
    expect(await page.evaluate(() => "agentUI" in window)).toBe(false);
    expect(problems).toEqual([]);
  });

  test("with the in-place flag on, a view renders beside a card with the same frame and layout facts, and undo restores the page exactly", async ({ page }) => {
    servers.push(await devServer(IN_PLACE_PORT, "in-place", { experimental: { inPlace: true } }));
    await openApp(page, `http://localhost:${IN_PLACE_PORT}/`, "Dashboard");
    const tools = await page.evaluate(() => window.agentUI!.tools.find((tool) => tool.name === "run")!.description);
    expect(tools).toContain("surface: { beside: words }");

    const picture = () =>
      page.evaluate(() => ({
        html: document.querySelector("main")!.innerHTML,
        boxes: [...document.querySelectorAll("main .app-card")].map((card) => JSON.stringify(card.getBoundingClientRect())),
      }));
    const before = await picture();

    const result = await render(page, NOTE, { title: "Revenue note", surface: { beside: "Revenue by month" } });
    expect(result.shown).toMatchObject({ surface: 'beside "Revenue by month"', title: "Revenue note" });
    expect(result.layout).toMatchObject({ empty: false, overflows: false });
    const placed = await page.evaluate(() => {
      const box = document.querySelector("[data-agent-ui-in-place]")!;
      const previous = box.previousElementSibling!;
      return { after: previous.querySelector("h2, h3, h4, [role=heading]")?.textContent, parent: getComputedStyle(box.parentElement!).display };
    });
    expect(placed).toEqual({ after: "Revenue by month", parent: "grid" });
    const frame = page.getByRole("region", { name: 'Assistant view in the page, beside "Revenue by month"' });
    await expect(frame.getByText("Made by the assistant")).toBeVisible();
    await expect(frame.getByRole("button", { name: "Keep" })).toHaveCount(0);
    await page.screenshot({ path: `${SHOTS}surface-in-place.png`, fullPage: true });

    await frame.getByRole("button", { name: /^Undo/ }).click();
    await expect(page.locator("[data-agent-ui-in-place]")).toHaveCount(0);
    expect(await picture()).toEqual(before);

    const again = await render(page, NOTE, { title: "Revenue note", surface: { beside: "Revenue by month" } });
    value(await run(page, `return remove(${JSON.stringify(again.id)})`));
    expect(await picture()).toEqual(before);

    const missing = await run(page, `await render("<Text>x</Text>", { surface: { beside: "Nothing like this" } })`);
    expect(missing.error?.message).toContain('beside "Nothing like this": nothing on screen has these words');
  });

  test("without the flag, beside is not offered and is refused", async ({ page }) => {
    servers.push(await devServer(IN_PLACE_PORT + 3, "no-in-place", {}));
    await openApp(page, `http://localhost:${IN_PLACE_PORT + 3}/`, "Dashboard");
    expect(await page.evaluate(() => window.agentUI!.tools.find((tool) => tool.name === "run")!.description)).not.toContain("beside");
    const refused = await run(page, `await render("<Text>x</Text>", { surface: { beside: "Revenue by month" } })`);
    expect(refused.error?.message).toContain('surface is "panel", "modal" or the name of a surface see_screen lists, not {"beside":"Revenue by month"}');
  });
});
