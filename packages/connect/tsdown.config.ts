import { defineConfig } from "tsdown"

export default defineConfig({
  entry: {
    index: "src/index.ts",
    tools: "src/tools.ts",
    "ai-sdk": "src/ai-sdk.ts",
    "ai-sdk-server": "src/ai-sdk-server.ts",
    "assistant-ui": "src/assistant-ui.tsx",
    copilotkit: "src/copilotkit.tsx",
    "ag-ui": "src/ag-ui.ts",
  },
  outDir: "dist",
  format: "esm",
  platform: "neutral",
  target: "es2022",
  fixedExtension: false,
  sourcemap: true,
  hash: false,
  dts: { tsc: { eager: true } },
})
