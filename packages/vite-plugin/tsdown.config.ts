import { defineConfig } from "tsdown"

const shared = { outDir: "dist", format: "esm", fixedExtension: false, sourcemap: true, hash: false } as const

export default defineConfig([
  { ...shared, entry: { index: "src/index.ts" }, platform: "node", target: "node20.19", dts: { tsc: { eager: true } } },
  { ...shared, entry: { client: "src/client.ts" }, platform: "browser", target: "es2022", dts: { tsc: { eager: true } } },
  {
    ...shared,
    entry: { runtime: "src/runtime.ts", "live-runtime": "../live/src/runtime.ts", "mcp-page": "src/mcp-page.ts" },
    platform: "browser",
    target: "es2022",
    dts: false,
    deps: { neverBundle: [/^virtual:/, /^react(\/|$)/] },
  },
])
