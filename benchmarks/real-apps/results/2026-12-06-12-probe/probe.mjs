import { chromium } from "../../node_modules/@playwright/test/index.mjs"
import { addPlugin, apps, startApp } from "../../apps.mjs"
import { readFileSync } from "node:fs"
import { tasks } from "../../tasks.mjs"
const which = process.argv[2]
const start = process.argv[3]
const calls = JSON.parse(readFileSync(process.argv[4], "utf8"))
const cut = Number(process.argv[5] ?? 600)
const app = apps[which]
const plugin = addPlugin(app)
let server
const out = { calls: [] }
try {
  server = await startApp(app, () => {})
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ ...app.contextOptions, viewport: { width: 1280, height: 900 } })
  await app.prepare(context, { toasts: [], blocked: [], approvals: [], visited: [], pageErrors: [] })
  await context.addInitScript(() => { const t = setInterval(() => { if (window.agentUI?.setApprover) { window.agentUI.setApprover(async () => true); clearInterval(t) } }, 50) })
  const page = await context.newPage()
  await app.seed(page, server.base)
  const seed = start.startsWith("task:") ? await app.snapshot(page) : null
  await page.goto(server.base + (start.startsWith("task:") ? tasks[start.slice(5)].start(seed) : start))
  await page.waitForTimeout(2500)
  for (const call of calls) {
    const t0 = Date.now()
    const r = call.eval
      ? await page.evaluate(call.eval).catch((e) => "threw " + e.message)
      : await page.evaluate(([tool, args]) => window.agentUI.call(tool, args).then((r) => r, (e) => "threw " + e.message), [call.tool, call.args])
    out.calls.push({ ms: Date.now() - t0, r: JSON.stringify(r).slice(0, cut) })
  }
  await browser.close()
} catch (e) { out.error = String(e.stack ?? e) }
finally { server?.stop(); plugin.remove() }
console.log(JSON.stringify(out, null, 1))
process.exit(0)
