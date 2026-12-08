import { chromium } from "@playwright/test"
import { addPlugin, apps, startApp } from "../../../real-apps/apps.mjs"

const scripts = JSON.parse(process.argv[2])
const app = apps.actual
const plugin = addPlugin(app)
let server
const cleanup = () => { try { plugin.remove() } catch {} ; try { server?.stop() } catch {} }
process.on("SIGINT", () => { cleanup(); process.exit(1) })
process.on("exit", cleanup)
try {
  server = await startApp(app, () => {})
  const base = `http://${app.host}:${app.port}`
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...app.contextOptions })
  const page = await context.newPage()
  await app.seed(page, base)
  const seed = await app.snapshot(page)
  await page.goto(`${base}/accounts/${seed.accounts["Bank of America"]}`)
  await page.waitForTimeout(1500)
  await page.waitForFunction(() => window.agentUI, null, { timeout: 60000 })
  for (const script of scripts) {
    const answer = await page.evaluate((script) => window.agentUI.call("run", { script }), script)
    console.log(JSON.stringify(answer, null, 1))
  }
  if (process.env.SEE) console.log((await page.evaluate(() => window.agentUI.call("see_screen", {}))).controls?.filter((c) => /Notes|Date|Payee/.test(c)).join("\n"))
  await browser.close()
} finally {
  cleanup()
}
