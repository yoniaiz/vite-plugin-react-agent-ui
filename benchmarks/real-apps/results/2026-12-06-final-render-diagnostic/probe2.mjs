import { chromium } from "../../node_modules/@playwright/test/index.mjs"
import { addPlugin, apps, startApp } from "../../apps.mjs"
const which = process.argv[2]
const app = apps[which]
const plugin = addPlugin(app)
let server
const out = {}
try {
  server = await startApp(app, console.log)
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ ...app.contextOptions, viewport: { width: 1280, height: 900 } })
  await app.prepare(context, { toasts: [], blocked: [], approvals: [], visited: [], pageErrors: [] })
  await context.addInitScript(() => { const t = setInterval(() => { if (window.agentUI?.setApprover) { window.agentUI.setApprover(async () => true); clearInterval(t) } }, 50) })
  const page = await context.newPage()
  const errs = []
  page.on("pageerror", (e) => errs.push("pageerror " + String(e.message).split("\n")[0]))
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errs.push(m.type() + " " + m.text().slice(0, 300)))
  await app.seed(page, server.base)
  const start = { actual: "/budget", shadcn: "/users", posters: "/#/" }[which]
  await page.goto(server.base + start)
  await page.waitForTimeout(2500)
  out.mountMarkers = await page.evaluate(() => ({
    surfaces: [...document.querySelectorAll("[data-agent-ui-surface]")].map((e) => e.tagName + ":" + e.getAttribute("data-agent-ui-surface")),
    bodyLast: [...document.body.children].slice(-4).map((e) => e.tagName + "." + e.className + "#" + e.id),
  }))
  out.render = await page.evaluate(() => window.agentUI.call("run", { script: 'return await render(`<div><button>Accept</button><button>Post today</button> hi</div>`, { title: "Probe" })' }).then((r) => JSON.stringify(r).slice(0, 800), (e) => "threw " + e.message))
  out.registry = await page.evaluate(() => { const r = globalThis[Symbol.for("agent-ui.render.registry")]; return r ? { mounts: r.mounts, host: Boolean(r.host), hostKeys: r.host ? Object.keys(r.host) : [], version: r.version, listeners: r.listeners.size, places: (r.places||[]).length } : "no registry" }); out.reactCopies = await page.evaluate(() => performance.getEntriesByType("resource").map(e => e.name).filter(n => /react(-dom)?[._]|chunk-|agent-ui/.test(n)).slice(0, 40))
  out.after = await page.evaluate(() => [...document.querySelectorAll("[data-agent-ui-surface]")].map((e) => e.tagName + " hidden=" + e.hidden + " text=" + e.innerText.slice(0, 200)))
  if (which === "posters") {
    const steps = [
      ["menu Reviews", () => page.getByRole("menuitem", { name: "Reviews" }).or(page.getByRole("link", { name: "Reviews" })).first().click({ timeout: 3000 })],
      ["url", () => page.waitForURL(/#\/reviews/, { timeout: 5000 })],
      ["Add filter", () => page.getByRole("button", { name: "Add filter" }).click({ timeout: 3000 })],
      ["Status item", () => page.getByRole("menuitemcheckbox", { name: "Status" }).click({ timeout: 3000 })],
      ["Status combobox", () => page.getByRole("combobox", { name: "Status" }).click({ timeout: 3000 })],
      ["Pending option", () => page.getByRole("option", { name: "Pending" }).click({ timeout: 3000 })],
      ["wait", () => page.waitForTimeout(1500)],
      ["row checkbox", () => page.getByRole("main").getByRole("row").nth(1).getByRole("checkbox").check({ timeout: 3000 })],
      ["bulk Accept", () => page.getByRole("main").getByRole("button", { name: "Accept", exact: true }).click({ timeout: 3000 })],
    ]
    out.steps = []
    for (const [name, step] of steps) {
      try { await step(); out.steps.push(name + " ok") } catch (e) { out.steps.push(name + " FAIL " + String(e.message).split("\n").slice(0, 12).join(" | ")); break }
    }
    out.panelAfter = await page.evaluate(() => [...document.querySelectorAll("[data-agent-ui-surface]")].map((e) => e.tagName + " hidden=" + e.hidden + " text=" + e.innerText.slice(0, 120)))
  }
  out.errs = errs.slice(0, 15)
  await browser.close()
} catch (e) { out.error = String(e.stack ?? e) }
finally { server?.stop(); plugin.remove() }
console.log(JSON.stringify(out, null, 1))
process.exit(0)
