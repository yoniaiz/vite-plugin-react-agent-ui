import { checkCode } from "../../../../packages/vite-plugin/src/readiness.ts"
import { apps } from "../../apps.mjs"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
const roots = { ...Object.fromEntries(Object.entries(apps).map(([name, app]) => [name, path.dirname(path.join(app.repo, app.viteConfig))])), demo: path.resolve(import.meta.dirname, "../../../../apps/demo") }
for (const [name, root] of Object.entries(roots)) {
  const cache = mkdtempSync(path.join(tmpdir(), "ox-"))
  const t0 = Date.now()
  const entries = await checkCode(root, cache, [path.join(root, "node_modules")])
  console.log(name, root, `${Date.now() - t0} ms`, entries.length)
  for (const e of entries) console.log("  ", e.rule, e.at, e.element.slice(0, 90))
  rmSync(cache, { recursive: true, force: true })
}
