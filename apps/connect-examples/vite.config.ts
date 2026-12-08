import agentUI from "vite-plugin-react-agent-ui"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { brainServer } from "./server/plugin.ts"

export default defineConfig({
  plugins: [react(), agentUI(), brainServer()],
})
