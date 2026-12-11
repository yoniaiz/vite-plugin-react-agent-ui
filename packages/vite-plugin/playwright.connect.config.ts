import { fileURLToPath } from "node:url"
import { defineConfig, devices } from "@playwright/test"

const port = 6310
const examples = fileURLToPath(new URL("../../apps/connect-examples", import.meta.url))

export default defineConfig({
  testDir: "test/connect",
  timeout: 60_000,
  workers: 2,
  use: { headless: true, baseURL: `http://localhost:${port}`, viewport: { width: 1200, height: 900 } },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1200, height: 900 } } }],
  webServer: {
    command: `pnpm exec vite --port ${port} --strictPort`,
    cwd: examples,
    url: `http://localhost:${port}/plain/`,
    reuseExistingServer: false,
  },
})
