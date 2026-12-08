import { defineConfig, devices } from "@playwright/test";

const dev = 6140;
const prod = 6141;
const config = "test/vite.config.ts";

export default defineConfig({
  testDir: "test/specs",
  timeout: 90_000,
  workers: 1,
  use: { ...devices["Desktop Chrome"], headless: true, viewport: { width: 1440, height: 900 } },
  projects: [
    { name: "dev", testMatch: "panel.spec.ts", use: { baseURL: `http://localhost:${dev}` } },
    { name: "prod-csp", testMatch: "panel.spec.ts", use: { baseURL: `http://localhost:${prod}` } },
    { name: "mount", testMatch: "mount.spec.ts" },
  ],
  webServer: [
    {
      command: `pnpm exec vite --config ${config} --port ${dev} --strictPort`,
      url: `http://localhost:${dev}`,
      reuseExistingServer: false,
    },
    {
      command: `RENDER_CSP=1 pnpm exec vite build --config ${config} && RENDER_CSP=1 pnpm exec vite preview --config ${config} --port ${prod} --strictPort`,
      url: `http://localhost:${prod}`,
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
