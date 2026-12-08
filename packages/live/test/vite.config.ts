import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { liveTransform } from "../src/index.ts";

const demo = fileURLToPath(new URL("../../../apps/demo", import.meta.url));
const here = fileURLToPath(new URL(".", import.meta.url));

function exposeLive(): Plugin {
  return {
    name: "test:expose-live",
    transformIndexHtml: {
      order: "pre",
      handler: () => [
        {
          tag: "script",
          attrs: { type: "module" },
          children: `import { live } from "virtual:agent-ui-live"; window.__live = live;`,
          injectTo: "head-prepend",
        },
      ],
    },
  };
}

export default defineConfig({
  root: demo,
  cacheDir: `${here}../node_modules/.vite-demo`,
  plugins: [exposeLive(), liveTransform(), react()],
  build: { outDir: `${here}../test-output/demo`, emptyOutDir: true },
  logLevel: "warn",
});
