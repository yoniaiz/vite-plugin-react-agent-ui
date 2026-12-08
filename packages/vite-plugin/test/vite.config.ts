import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"
import agentUI from "../src/index.ts"

export default defineConfig(({ mode }) => ({
  root: fileURLToPath(new URL("./app", import.meta.url)),
  plugins: [react(), agentUI({ enabled: mode !== "off" })],
  build: { outDir: fileURLToPath(new URL(`../test-output/${mode}`, import.meta.url)), emptyOutDir: true },
}))
