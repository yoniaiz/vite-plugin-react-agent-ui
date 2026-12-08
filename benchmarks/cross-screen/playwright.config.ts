import { defineConfig, devices } from "@playwright/test"

const port = 6131

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: { headless: true, baseURL: `http://localhost:${port}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm dev",
    env: { BENCHMARK_PORT: String(port) },
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
})
