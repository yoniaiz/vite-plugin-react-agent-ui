import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { liveTransform } from "../../src/index.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const modules = fileURLToPath(new URL("../../node_modules", import.meta.url));

function exposeLive(): Plugin {
  return {
    name: "test:expose-live",
    transformIndexHtml: {
      order: "pre",
      handler: () => [
        { tag: "script", attrs: { type: "module" }, children: `import { live } from "virtual:agent-ui-live"; window.__live = live;`, injectTo: "head-prepend" },
      ],
    },
  };
}

export default defineConfig({
  root: here,
  cacheDir: `${modules}/.vite-react18`,
  resolve: {
    alias: [
      { find: /^react-dom(\/.*)?$/, replacement: `${modules}/react-dom18$1` },
      { find: /^react(\/.*)?$/, replacement: `${modules}/react18$1` },
    ],
  },
  plugins: [exposeLive(), liveTransform(), react()],
  logLevel: "warn",
});
