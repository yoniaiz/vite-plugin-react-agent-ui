// Modified from vercel-labs/ui benchmarks/agent at f7d6fed; see NOTICE.md.
import agentUI from "vite-plugin-react-agent-ui"
import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"

const PLUGIN_MODE = "agent-ui"
const STRICT_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'"

export default defineConfig(({ mode }) =>
  mode === PLUGIN_MODE
    ? {
        plugins: [react(), agentUI()],
        resolve: {
          alias: [
            {
              find: /^@ui-sdk\/core\/agent$/,
              replacement: fileURLToPath(new URL("./src/agent-ui-harness.ts", import.meta.url)),
            },
          ],
        },
        build: { outDir: "dist-agent-ui" },
        preview: { headers: { "Content-Security-Policy": STRICT_CSP } },
      }
    : { plugins: [react()] }
)
