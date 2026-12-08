import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import react from "@vitejs/plugin-react";
import { build, preview, type Plugin, type PreviewServer } from "vite";
import { liveTransform } from "../../src/index.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const out = fileURLToPath(new URL("../../test-output/", import.meta.url));
const COUNT = 2000;
const RUNS = Number(process.env.RUNS ?? 15);

interface Run {
  mount: number;
  update: number;
  unmount: number;
  heap: number;
  query: { mounted: number; data: number; read: number; instances: number } | null;
}

function exposeLive(): Plugin {
  return {
    name: "bench:expose-live",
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

async function variant(name: string, plugins: Plugin[], port: number) {
  const outDir = `${out}bench-${name}`;
  await build({ configFile: false, root, logLevel: "warn", plugins: [...plugins, react()], build: { outDir, emptyOutDir: true } });
  const js = readdirSync(`${outDir}/assets`).filter((file) => file.endsWith(".js"));
  const gzip = js.reduce((sum, file) => sum + gzipSync(readFileSync(`${outDir}/assets/${file}`)).length, 0);
  const server: PreviewServer = await preview({
    configFile: false,
    root,
    logLevel: "warn",
    build: { outDir },
    preview: { port, strictPort: true },
  });
  return { name, server, url: `http://localhost:${port}/`, gzip, runs: [] as Run[] };
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const off = await variant("off", [], 6131);
const on = await variant("on", [exposeLive(), liveTransform()], 6132);
const browser = await chromium.launch({ headless: true });

try {
  for (let i = 0; i < RUNS * 2; i++) {
    const current = i % 2 === 0 ? off : on;
    const context = await browser.newContext();
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.goto(current.url);
    await page.waitForFunction(() => typeof window.bench === "object");

    const heapNow = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      return (await cdp.send("Runtime.getHeapUsage")).usedSize;
    };

    await page.evaluate((count) => {
      window.bench.mount(count);
      window.bench.unmount();
    }, 200);
    const before = await heapNow();
    const mount = await page.evaluate((count) => window.bench.mount(count), COUNT);
    if ((await page.evaluate(() => window.bench.rows())) !== COUNT) throw new Error("rows missing");
    const heap = (await heapNow()) - before;
    const update = await page.evaluate((count) => window.bench.update(count), COUNT);
    const query = await page.evaluate(() => window.bench.query());
    const unmount = await page.evaluate(() => window.bench.unmount());
    current.runs.push({ mount, update, unmount, heap, query });
    await context.close();
  }
} finally {
  await browser.close();
  await off.server.close();
  await on.server.close();
}

const row = (label: string, pick: (run: Run) => number, unit: string, digits = 1) => {
  const a = median(off.runs.map(pick));
  const b = median(on.runs.map(pick));
  const ratio = a === 0 ? "" : ` (${b >= a ? "+" : ""}${(((b - a) / a) * 100).toFixed(0)}%)`;
  console.log(`| ${label} | ${a.toFixed(digits)} ${unit} | ${b.toFixed(digits)} ${unit} | ${(b - a).toFixed(digits)} ${unit}${ratio} |`);
};

console.log(`${COUNT} rows, ${RUNS} runs per variant, alternating, production build, medians`);
console.log("| | without transform | with transform | cost |");
console.log("| --- | --- | --- | --- |");
row("mount (render + commit, flushSync)", (run) => run.mount, "ms");
row("update all rows with new data", (run) => run.update, "ms");
row("unmount", (run) => run.unmount, "ms");
row("heap after mount, after GC", (run) => run.heap / 1024, "KB", 0);
console.log(`| JS bundle, gzip | ${(off.gzip / 1024).toFixed(1)} KB | ${(on.gzip / 1024).toFixed(1)} KB | ${((on.gzip - off.gzip) / 1024).toFixed(1)} KB |`);
const queries = on.runs.map((run) => run.query!).filter(Boolean);
console.log(
  `live queries with ${queries[0]?.instances} instances mounted: mounted() ${median(queries.map((q) => q.mounted)).toFixed(1)} ms, data("item") ${median(queries.map((q) => q.data)).toFixed(1)} ms, read("List.items") ${median(queries.map((q) => q.read)).toFixed(1)} ms`,
);
