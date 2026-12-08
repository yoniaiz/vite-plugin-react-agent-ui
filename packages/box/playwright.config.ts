import { defineConfig } from "@playwright/test";

const port = 6123;

export default defineConfig({
  testDir: "browser",
  testMatch: "box.spec.ts",
  outputDir: "test-results/playwright",
  use: { baseURL: `http://localhost:${port}`, headless: true },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: "node browser/serve.mjs",
    env: { BOX_TEST_PORT: String(port) },
    url: `http://localhost:${port}/`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
