import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import type { RenderResult } from "../../src/index.ts";
import type { MountStrategy } from "../../src/transform.ts";
import { renderTestConfig, type TestApp } from "../config.ts";

interface Probe {
  app: TestApp;
  strategy: string;
  placed: boolean;
  theme: string;
  router: string;
}

const OUTPUT = fileURLToPath(new URL("../../test-output/mount-evaluation.json", import.meta.url));
const FIRST_PORT = 6150;

const THEME_PROBE = `
function ThemeProbe() {
  const theme = useMantineTheme();
  return <Button data-probe="theme">{theme.primaryColor}</Button>;
}`;

const ROUTER_PROBE = `
function RouterProbe() {
  const location = useLocation();
  const navigate = useNavigate();
  return <button data-probe="router" onClick={() => navigate(location.pathname === "/" ? TARGET : "/")}>{location.pathname}</button>;
}`;

const CASES: { app: TestApp; strategy: MountStrategy[]; target: string; primary: string; expected: { theme: boolean; router: boolean } }[] = [
  { app: "demo", strategy: ["render-wrap"], target: "/customers", primary: "brand", expected: { theme: false, router: false } },
  { app: "demo", strategy: ["render"], target: "/customers", primary: "brand", expected: { theme: true, router: false } },
  { app: "demo", strategy: ["routes"], target: "/customers", primary: "brand", expected: { theme: true, router: true } },
  { app: "fixture", strategy: ["render-wrap"], target: "/reports", primary: "forest", expected: { theme: false, router: false } },
  { app: "fixture", strategy: ["render"], target: "/reports", primary: "forest", expected: { theme: false, router: false } },
  { app: "fixture", strategy: ["routes"], target: "/reports", primary: "forest", expected: { theme: true, router: true } },
  { app: "demo", strategy: ["routes", "render"], target: "/customers", primary: "brand", expected: { theme: true, router: true } },
  { app: "fixture", strategy: ["routes", "render"], target: "/reports", primary: "forest", expected: { theme: true, router: true } },
];

const results: Probe[] = [];

test.afterAll(() => {
  mkdirSync(fileURLToPath(new URL("../../test-output", import.meta.url)), { recursive: true });
  writeFileSync(OUTPUT, `${JSON.stringify(results, null, 2)}\n`);
});

CASES.forEach((item, index) => {
  test(`${item.app} with the ${item.strategy.join(" + ")} mount: theme ${item.expected.theme ? "yes" : "no"}, router ${item.expected.router ? "yes" : "no"}`, async ({ page }) => {
    const server: ViteDevServer = await createServer({
      ...renderTestConfig({ app: item.app, strategies: item.strategy }),
      server: { port: FIRST_PORT + index, strictPort: true },
    });
    await server.listen();
    try {
      await page.goto(`http://localhost:${FIRST_PORT + index}/`);
      await page.waitForFunction(() => Boolean(window.__render));
      await page.waitForLoadState("networkidle");

      const describe = (result: RenderResult) => ("errors" in result ? `error: ${result.errors.map((e) => e.message).join("; ")}` : "rendered");
      const theme = await page.evaluate((source) => window.__render.render({ title: "Theme", source }), THEME_PROBE);
      const router = await page.evaluate((source) => window.__render.render({ title: "Router", source }), ROUTER_PROBE.replace("TARGET", JSON.stringify(item.target)));

      const probe: Probe = { app: item.app, strategy: item.strategy.join(" + "), placed: false, theme: describe(theme), router: describe(router) };
      if (!("errors" in theme && theme.errors[0]?.kind === "no-mount")) probe.placed = true;

      if ("shown" in theme) {
        await page.getByRole("tab", { name: "Theme" }).click();
        const button = page.locator("[data-probe=theme]");
        await expect(button).toHaveText(item.primary);
        const background = await button.evaluate((element) => getComputedStyle(element).backgroundColor);
        probe.theme = `${item.primary}, button ${background}`;
      }
      if ("shown" in router) {
        await page.getByRole("tab", { name: "Router" }).click();
        const link = page.locator("[data-probe=router]");
        await expect(link).toHaveText("/");
        await link.click();
        await expect(page).toHaveURL(new RegExp(`${item.target}$`));
        await expect(link).toHaveText(item.target);
        probe.router = `navigated / -> ${item.target}`;
      }
      results.push(probe);

      expect({ theme: "shown" in theme, router: "shown" in router }).toEqual(item.expected);
    } finally {
      await server.close();
    }
  });
});
