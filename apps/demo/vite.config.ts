import agentUI from "vite-plugin-react-agent-ui";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), agentUI()],
  server: { port: 5500, strictPort: true },
  preview: { port: 5500, strictPort: true },
});
