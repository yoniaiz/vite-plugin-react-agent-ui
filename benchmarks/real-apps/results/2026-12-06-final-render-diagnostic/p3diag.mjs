import { readFileSync } from "node:fs"
import { chromium } from "../../node_modules/@playwright/test/index.mjs"
import { addPlugin, apps, startApp } from "../../apps.mjs"
const app = apps.posters
const plugin = addPlugin(app)
let server
const out = {}
const view = readFileSync(new URL("./p3-view.js", import.meta.url), "utf8").replace('await remove("view-2"); ', "").replace('return await replace("view-1", v, { title: "Pending reviews" });', 'return await render(v, { title: "Pending reviews" });')
try {
  server = await startApp(app, console.log)
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  await app.prepare(context, { toasts: [], blocked: [], approvals: [], visited: [], pageErrors: [] })
  await context.addInitScript(() => { const t = setInterval(() => { if (window.agentUI?.setApprover) { window.agentUI.setApprover(async () => true); clearInterval(t) } }, 50) })
  const page = await context.newPage()
  await app.seed(page, server.base)
  await page.waitForTimeout(1500)
  const pending = () => page.evaluate(() => window.restServer.database.getAll("reviews").filter((r) => r.status === "pending").length)
  const panel = page.locator("aside").filter({ hasText: /made by the assistant/i }).last()
  const accepts = () => panel.getByRole("button", { name: /^accept$/i }).count()
  out.render = await page.evaluate((script) => window.agentUI.call("run", { script }).then((r) => JSON.stringify(r).slice(0, 200)), view)
  await page.waitForTimeout(1500)
  out.start = { pending: await pending(), shown: await accepts() }
  const click = (loc) => loc.dispatchEvent("click")
  await page.getByRole("menuitem", { name: "Reviews" }).or(page.getByRole("link", { name: "Reviews" })).first().click({ timeout: 3000 })
  await page.waitForURL(/#\/reviews/)
  await page.evaluate(() => { location.hash = "#/reviews?filter=" + encodeURIComponent(JSON.stringify({ status: "pending" })) })
  await page.waitForTimeout(2000)
  const list = page.getByRole("main")
  const steps = []
  try {
    await list.getByRole("row").nth(1).getByRole("checkbox").check({ timeout: 3000 }); steps.push("checked first pending row (filter set through the hash, not the covered Add filter button)")
  } catch (e) { steps.push("check FAIL " + String(e.message).split("\n")[0]) }
  out.firstRowStatus = await list.getByRole("row").nth(1).innerText().catch(() => null)
  try { await list.getByRole("button", { name: "Accept", exact: true }).click({ timeout: 3000 }); steps.push("bulk Accept clicked normally") } catch (e) { steps.push("bulk Accept normal FAIL; dispatching"); await click(list.getByRole("button", { name: "Accept", exact: true })) }
  await page.waitForTimeout(5000)
  out.afterBulk = { pending: await pending(), shown: await accepts() }
  const before = await page.evaluate(() => window.restServer.database.getAll("reviews").map(({ id, status }) => ({ id, status })))
  await panel.getByRole("button", { name: /^accept$/i }).first().click({ timeout: 3000 })
  await page.waitForTimeout(3000)
  const now = await page.evaluate(() => window.restServer.database.getAll("reviews").map(({ id, status }) => ({ id, status })))
  out.flipped = now.filter((r, i) => r.status !== before[i].status).map((r) => ({ ...r, was: before.find((b) => b.id === r.id).status }))
  out.afterPanelClick = { pending: await pending(), shown: await accepts() }
  out.steps = steps
  await browser.close()
} catch (e) { out.error = String(e.stack ?? e) }
finally { server?.stop(); plugin.remove() }
console.log(JSON.stringify(out, null, 1))
process.exit(0)
