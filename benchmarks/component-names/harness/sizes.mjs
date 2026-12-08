import { spawn } from "node:child_process"
import { writeFileSync } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"
import { chromium } from "@playwright/test"
import { addPlugin, apps, startApp } from "../../real-apps/apps.mjs"
import { tasks } from "../../real-apps/tasks.mjs"

const { values: flags } = parseArgs({ options: { out: { type: "string" }, real: { type: "boolean", default: true } } })

const DEMO_ROUTES = ["/", "/invoices", "/invoices/1001", "/transactions", "/customers", "/customers/new", "/settings/profile", "/settings/notifications", "/settings/team", "/support"]
const REAL_TASKS = ["A1", "A2", "S1", "S2", "P1", "P2"]
const SETTLE_MS = 1000
const here = import.meta.dirname
const children = []

function serve(folder, port) {
  const child = spawn("pnpm", ["dev"], { cwd: path.join(here, "..", "..", folder), env: { ...process.env, BENCHMARK_PORT: String(port) }, stdio: ["ignore", "inherit", "inherit"], detached: true })
  children.push(child)
  return `http://localhost:${port}`
}

async function ready(url) {
  for (let tries = 0; tries < 120; tries++) {
    if (await fetch(url).then((response) => response.ok, () => false)) return
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`${url} did not start`)
}

async function measure(page) {
  await page.waitForFunction(() => window.agentUI?.call, null, { timeout: 30_000 })
  const answer = await page.evaluate(() => window.agentUI.call("see_screen", {}))
  const text = JSON.stringify(answer)
  return { chars: text.length, controls: JSON.stringify(answer.controls).length, components: (text.match(/\(component /g) ?? []).length }
}

async function fixtures(browser) {
  const sizes = {}
  const demo = serve("cross-screen", 6151)
  const fixture = serve("component-names", 6152)
  await ready(demo)
  await ready(fixture)
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  for (const route of DEMO_ROUTES) {
    await page.goto(`${demo}${route}`)
    await page.waitForSelector("h1")
    await page.waitForTimeout(SETTLE_MS)
    sizes[`demo ${route}`] = await measure(page)
  }
  await page.goto(fixture)
  await page.waitForSelector("h1")
  sizes["fixture /"] = await measure(page)
  await page.close()
  return sizes
}

async function realApps(browser) {
  const sizes = {}
  for (const name of [...new Set(REAL_TASKS.map((id) => tasks[id].app))]) {
    const app = apps[name]
    const plugin = addPlugin(app)
    let running = null
    try {
      running = await startApp(app, () => {})
      for (const id of REAL_TASKS.filter((task) => tasks[task].app === name)) {
        const context = await browser.newContext({ ...app.contextOptions, viewport: { width: 1280, height: 900 } })
        await app.prepare(context, { toasts: [], blocked: [], approvals: [], visited: [], loads: [], pageErrors: [] })
        const page = await context.newPage()
        await app.seed(page, running.base)
        const seed = await app.snapshot(page)
        await page.goto(`${running.base}${tasks[id].start(seed)}`)
        await page.waitForLoadState("networkidle").catch(() => {})
        await page.waitForTimeout(SETTLE_MS)
        sizes[`${name} ${id} ${tasks[id].start(seed).replace(/accounts\/.*/, "accounts/…")}`] = await measure(page)
        await context.close()
      }
    } finally {
      running?.stop()
      plugin.remove()
    }
  }
  return sizes
}

const browser = await chromium.launch({ headless: true })
try {
  const sizes = { ...(await fixtures(browser)), ...(flags.real ? await realApps(browser) : {}) }
  console.log(JSON.stringify(sizes, null, 1))
  if (flags.out) writeFileSync(flags.out, JSON.stringify(sizes, null, 2))
} finally {
  await browser.close()
  for (const child of children) {
    try {
      process.kill(-child.pid, "SIGTERM")
    } catch {}
  }
}
process.exit(0)
