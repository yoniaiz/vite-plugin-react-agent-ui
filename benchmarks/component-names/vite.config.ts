import agentUI from "vite-plugin-react-agent-ui"
import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig, type Plugin } from "vite"

const STATE_URL = "/@component-names/state"
const STATE_FILE = fileURLToPath(new URL("./harness/state.js", import.meta.url))

function benchmarkState(): Plugin {
  return {
    name: "component-names-state",
    resolveId: (id) => (id === STATE_URL ? STATE_FILE : null),
    transformIndexHtml: () => [{ tag: "script", attrs: { type: "module", src: STATE_URL }, injectTo: "head" }],
  }
}

export default defineConfig({
  plugins: [react(), agentUI(), benchmarkState()],
  server: { port: Number(process.env.BENCHMARK_PORT ?? 5460), strictPort: true },
})
