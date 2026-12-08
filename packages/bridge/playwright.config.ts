import { defineConfig, devices } from "@playwright/test"

const port = 6110

export default defineConfig({
  testDir: "test/specs",
  timeout: 60_000,
  use: { headless: true, baseURL: `http://localhost:${port}`, viewport: { width: 480, height: 900 } },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 480, height: 900 } } }],
  webServer: {
    command: `pnpm exec vite --config test/vite.config.ts --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
})
