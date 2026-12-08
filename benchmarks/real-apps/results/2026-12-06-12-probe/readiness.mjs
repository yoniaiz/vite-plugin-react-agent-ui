import { chromium } from "../../node_modules/@playwright/test/index.mjs"
import { addPlugin, apps, startApp } from "../../apps.mjs"
const SCREENS = {
  posters: ["/#/", "/#/reviews", "/#/customers", "/#/orders", "/#/invoices", "/#/categories", "/#/products", "/#/segments"],
  actual: ["/budget", "/reports", "/accounts", "/schedules", "/payees", "/rules", "/settings"],
  shadcn: ["/", "/tasks", "/users", "/apps", "/chats", "/settings", "/settings/account", "/settings/appearance", "/settings/notifications", "/settings/display", "/help-center"],
}
const MODULE = "/@id/__x00__virtual:agent-ui/readiness"
const which = process.argv[2]
const app = apps[which]
const plugin = addPlugin(app)
let server
const out = { app: which, screens: {} }
try {
  const t0 = Date.now()
  server = await startApp(app, () => {})
  out.startMs = Date.now() - t0
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ ...app.contextOptions, viewport: { width: 1280, height: 900 } })
  await app.prepare(context, { toasts: [], blocked: [], approvals: [], visited: [], pageErrors: [] })
  const page = await context.newPage()
  await app.seed(page, server.base)
  for (const screen of SCREENS[which]) {
    await page.goto(server.base + screen)
    await page.waitForTimeout(3000)
    const r = await page.evaluate(async (url) => {
      const start = performance.now()
      const report = await (await import(url)).default.report()
      return { ms: Math.round(performance.now() - start), report }
    }, MODULE).catch((e) => ({ error: e.message }))
    out.screens[screen] = r.error ? r : { ms: r.ms, url: r.report.url, entries: r.report.entries }
  }
  await browser.close()
} catch (e) { out.error = String(e.stack ?? e) }
finally { server?.stop(); plugin.remove() }
console.log(JSON.stringify(out, null, 1))
process.exit(0)
