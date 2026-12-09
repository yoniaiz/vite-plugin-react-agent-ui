import path from "node:path"
import { defineConfig, devices } from "@playwright/test"

const REAL = process.env.PLAYGROUND_REAL === "1"
const PORT = REAL ? 6802 : 6801
const SPEND_LOG = path.join(import.meta.dirname, "test-output", "spend.jsonl")
const REAL_SPEND_LIMIT_USD = 1

export default defineConfig({
  testDir: "e2e",
  testMatch: REAL ? "real.spec.ts" : "mock.spec.ts",
  fullyParallel: !REAL,
  workers: REAL ? 1 : undefined,
  timeout: REAL ? 240_000 : 60_000,
  outputDir: "test-output/results",
  use: { baseURL: `http://localhost:${PORT}`, headless: true },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `pnpm exec vite --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "pipe",
    env: REAL
      ? { PLAYGROUND_SPEND_LOG: SPEND_LOG, PLAYGROUND_SPEND_LIMIT: String(REAL_SPEND_LIMIT_USD) }
      : { PLAYGROUND_MODEL: "mock" },
  },
})
