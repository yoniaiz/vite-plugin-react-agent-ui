import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // Rendering is phase 2 and not wired in: see specs/agent-ui/phase-2-rendering.md.
  testIgnore: "**/phase-2/**",
  fullyParallel: true,
  use: { baseURL: "http://localhost:5500", headless: true },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:5500",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
