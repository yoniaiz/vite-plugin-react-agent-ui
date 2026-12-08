import { build } from "esbuild";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outdir = join(here, "..", "test-results", "browser-bundle");
const port = Number(process.env.BOX_TEST_PORT ?? 6123);
const STRICT_CSP = "default-src 'self'; script-src 'self'";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm" };

const entries = (process.env.BOX_TEST_ENTRIES ?? "page").split(",");

await build({
  entryPoints: entries.map((name) => join(here, `${name}.tsx`)),
  outdir,
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "browser",
  external: ["module"],
  loader: { ".wasm": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});

createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);
  const csp = url.searchParams.get("csp") === "wasm" ? `${STRICT_CSP} 'wasm-unsafe-eval'` : STRICT_CSP;
  const name = url.pathname === "/" ? "page" : url.pathname.slice(1).replace(/\.html$/, "");
  try {
    if (extname(url.pathname) === "" || url.pathname.endsWith(".html")) {
      response.writeHead(200, { "Content-Type": TYPES[".html"], "Content-Security-Policy": csp });
      response.end(`<!doctype html><meta charset="utf-8"><title>box</title><div id="root"></div><script type="module" src="/${name}.js"></script>`);
      return;
    }
    const body = await readFile(join(outdir, url.pathname));
    response.writeHead(200, { "Content-Type": TYPES[extname(url.pathname)] ?? "application/octet-stream", "Content-Security-Policy": csp });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
}).listen(port, () => console.log(`box test server on ${port}`));
