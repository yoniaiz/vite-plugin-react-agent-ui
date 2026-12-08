import { defineConfig, devices } from "@playwright/test"

const port = 5490
const preview = 5491

export default defineConfig({
  testDir: "e2e",
  use: { headless: true },
  projects: [
    { name: "dev", testIgnore: /plugin-build/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${port}` } },
    { name: "plugin-build", testMatch: /plugin-build/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${preview}` } },
  ],
  webServer: [
    {
      command: `pnpm exec vite --port ${port} --strictPort`,
      url: `http://localhost:${port}`,
      reuseExistingServer: false,
    },
    {
      command: `pnpm exec vite build --mode agent-ui && pnpm exec vite preview --mode agent-ui --port ${preview} --strictPort`,
      url: `http://localhost:${preview}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
