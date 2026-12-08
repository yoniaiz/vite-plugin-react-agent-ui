import agentUI from "vite-plugin-react-agent-ui"
import react from "@vitejs/plugin-react"
import { fileURLToPath } from "node:url"
import { defineConfig, type Plugin } from "vite"

const STATE_URL = "/@cross-screen/state"
const STATE_FILE = fileURLToPath(new URL("./harness/state.js", import.meta.url))

function benchmarkState(): Plugin {
  return {
    name: "cross-screen-state",
    resolveId: (id) => (id === STATE_URL ? STATE_FILE : null),
    transformIndexHtml: () => [{ tag: "script", attrs: { type: "module", src: STATE_URL }, injectTo: "head" }],
  }
}

export default defineConfig({
  root: fileURLToPath(new URL("../../apps/demo", import.meta.url)),
  plugins: [react(), agentUI(), benchmarkState()],
  server: { port: Number(process.env.BENCHMARK_PORT ?? 5450), strictPort: true },
})
