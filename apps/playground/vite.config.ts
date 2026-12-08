import agentUI from "@agent-ui/vite-plugin"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { chatServer } from "./server/chat.ts"

export default defineConfig({
  plugins: [react(), agentUI(), chatServer()],
  server: { port: 5800, strictPort: true },
})
