import { defineConfig, devices } from "@playwright/test";

const dev = 6120;
const prod = 6121;
const react18 = 6122;
const packageHooks = 6123;
const config = "test/vite.config.ts";

export default defineConfig({
  testDir: "test/specs",
  timeout: 60_000,
  workers: 1,
  use: { headless: true, viewport: { width: 1280, height: 900 } },
  projects: [
    { name: "dev", testIgnore: /react18|package-hooks/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${dev}` } },
    { name: "prod", testIgnore: /react18|package-hooks/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${prod}` } },
    { name: "react18", testMatch: /react18/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${react18}` } },
    { name: "package-hooks", testMatch: /package-hooks/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${packageHooks}` } },
  ],
  webServer: [
    {
      command: `pnpm exec vite --config ${config} --port ${dev} --strictPort`,
      url: `http://localhost:${dev}`,
      reuseExistingServer: false,
    },
    {
      command: `pnpm exec vite build --config ${config} && pnpm exec vite preview --config ${config} --port ${prod} --strictPort`,
      url: `http://localhost:${prod}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: `pnpm exec vite --config test/react18/vite.config.ts --port ${react18} --strictPort`,
      url: `http://localhost:${react18}`,
      reuseExistingServer: false,
    },
    {
      command: `pnpm exec vite --config test/package-hooks/vite.config.ts --port ${packageHooks} --strictPort`,
      url: `http://localhost:${packageHooks}`,
      reuseExistingServer: false,
    },
  ],
});
