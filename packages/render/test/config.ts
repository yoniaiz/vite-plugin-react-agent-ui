import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCodeReader } from "@agent-ui/code-reader";
import react from "@vitejs/plugin-react";
import type { InlineConfig, Plugin } from "vite";
import { renderMount, type MountStrategy } from "../src/transform.ts";

export type TestApp = "demo" | "fixture";

export interface TestConfigOptions {
  app: TestApp;
  strategies?: MountStrategy[];
  csp?: string;
}

const here = fileURLToPath(new URL(".", import.meta.url));
const roots: Record<TestApp, string> = {
  demo: fileURLToPath(new URL("../../../apps/demo", import.meta.url)),
  fixture: path.join(here, "fixture"),
};

const EXPOSE_ID = "/@render-test/expose";
const TABLE_ID = "virtual:render-test-table";
const RESOLVED_TABLE = "\0render-test-table";
const HOOKS = [
  { name: "useMantineTheme", module: "@mantine/core" },
  { name: "useNavigate", module: "react-router" },
  { name: "useLocation", module: "react-router" },
];

export const STRICT_CSP = "script-src 'self'; object-src 'none'; base-uri 'self'";

function exported(file: string, name: string) {
  const code = readFileSync(file, "utf8");
  return new RegExp(`export\\s+(?:default\\s+)?(?:function|const|class|let)\\s+${name}\\b`).test(code) || new RegExp(`export\\s*\\{[^}]*\\b${name}\\b`).test(code);
}

function tableModule(root: string) {
  const reader = createCodeReader({ root });
  const vocabulary = reader.vocabulary();
  reader.dispose();

  const imports: string[] = [];
  const entries: string[] = [];
  const seen = new Set<string>();
  for (const component of vocabulary.components) {
    if (component.name.includes(".") || seen.has(component.name) || component.screen) continue;
    const from = component.source === "package" ? component.module : component.file ? path.join(root, component.file) : undefined;
    if (!from || (component.source === "app" && !exported(from, component.name))) continue;
    seen.add(component.name);
    const alias = `c${entries.length}`;
    imports.push(`import { ${component.name} as ${alias} } from ${JSON.stringify(from)};`);
    entries.push(`${JSON.stringify(component.name)}: ${alias}`);
  }
  HOOKS.forEach((hook, index) => imports.push(`import { ${hook.name} as h${index} } from ${JSON.stringify(hook.module)};`));

  const slim = {
    components: vocabulary.components.map(({ examples: _examples, description: _description, ...rest }) => ({ ...rest, examples: [] })),
  };
  return [
    ...imports,
    `export const components = { ${entries.join(", ")} };`,
    `export const hooks = { ${HOOKS.map((hook, index) => `${hook.name}: h${index}`).join(", ")} };`,
    `export const vocabulary = ${JSON.stringify(slim)};`,
    `export const tokens = ${JSON.stringify(vocabulary.tokens.map(({ name, value, uses }) => ({ name, value, uses })))};`,
  ].join("\n");
}

function renderTestPage(root: string): Plugin {
  const exposeFile = path.join(here, "expose.ts");
  const appEntry = path.join(root, "src/main.tsx");
  return {
    name: "test:render-page",
    enforce: "pre",
    transformIndexHtml: {
      order: "pre",
      handler: () => [{ tag: "script", attrs: { type: "module", src: EXPOSE_ID }, injectTo: "head-prepend" }],
    },
    async resolveId(id, importer) {
      if (id === EXPOSE_ID) return exposeFile;
      if (id === TABLE_ID) return RESOLVED_TABLE;
      if (importer === RESOLVED_TABLE && !id.startsWith("/")) return this.resolve(id, appEntry, { skipSelf: true });
      return null;
    },
    load(id) {
      return id === RESOLVED_TABLE ? tableModule(root) : null;
    },
  };
}

export function renderTestConfig(options: TestConfigOptions): InlineConfig {
  const root = roots[options.app];
  const name = [options.app, ...(options.strategies ?? ["default"])].join("-");
  const headers = options.csp ? { "Content-Security-Policy": options.csp } : undefined;
  return {
    configFile: false,
    root,
    cacheDir: path.join(here, `../node_modules/.vite-${name}`),
    plugins: [renderTestPage(root), renderMount({ strategies: options.strategies }), react()],
    build: { outDir: path.join(here, `../test-output/${name}`), emptyOutDir: true },
    optimizeDeps: {
      entries: ["index.html", path.join(here, "expose.ts")],
      include: [
        "@agent-ui/box > quickjs-emscripten-core",
        "@agent-ui/box > @jitl/quickjs-asmjs-mjs-release-sync",
        "@agent-ui/box > sucrase",
        "@agent-ui/markup > sucrase/dist/parser/index.js",
        "@agent-ui/markup > sucrase/dist/parser/tokenizer/index.js",
        "@agent-ui/markup > sucrase/dist/parser/tokenizer/types.js",
      ],
    },
    preview: { headers },
    server: { headers },
    logLevel: "warn",
  };
}
