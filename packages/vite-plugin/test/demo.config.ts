import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"
import agentUI from "../src/index.ts"

const root = fileURLToPath(new URL("../../../apps/demo", import.meta.url))

export default defineConfig(({ mode }) => ({
  root,
  plugins: [react(), agentUI({ enabled: mode !== "off", ...(mode === "exclude" ? { exclude: ["src/components"] } : {}) })],
  build: { outDir: fileURLToPath(new URL(`../test-output/demo-${mode}`, import.meta.url)), emptyOutDir: true },
}))
