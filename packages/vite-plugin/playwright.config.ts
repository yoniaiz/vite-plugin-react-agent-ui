import { defineConfig, devices } from "@playwright/test"

const dev = 6120
const preview = 6121
const config = "--config test/vite.config.ts"

export default defineConfig({
  testDir: "test/specs",
  timeout: 60_000,
  use: { headless: true },
  // Rendering is phase 2 and not wired in: see specs/agent-ui/phase-2-rendering.md.
  projects: [
    { name: "dev", testIgnore: /idle|navigation|app-map|design|install|readiness|surfaces|mcp|phase-2/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${dev}` } },
    { name: "preview", testIgnore: /idle|navigation|app-map|design|install|readiness|surfaces|mcp|phase-2/, use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${preview}` } },
    { name: "idle", testMatch: /idle/, testIgnore: /phase-2/, use: { ...devices["Desktop Chrome"] } },
    { name: "mcp", testMatch: /mcp/, use: { ...devices["Desktop Chrome"] } },
    { name: "app-map", testMatch: /navigation|app-map|install|readiness/, testIgnore: /phase-2/, use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    {
      command: `pnpm exec vite ${config} --port ${dev} --strictPort`,
      url: `http://localhost:${dev}`,
      reuseExistingServer: false,
    },
    {
      command: `pnpm exec vite build ${config} && pnpm exec vite preview ${config} --port ${preview} --strictPort`,
      url: `http://localhost:${preview}`,
      reuseExistingServer: false,
    },
  ],
})
