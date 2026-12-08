import agentUI from "@agent-ui/vite-plugin"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { brainServer } from "./server/plugin.ts"

export default defineConfig({
  plugins: [react(), agentUI(), brainServer()],
})
