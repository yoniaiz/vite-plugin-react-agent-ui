import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { build, preview, type PreviewServer } from "vite"

type Counts = Record<string, number>
type Sample = { counts: Counts; longTasks: number; scriptMs: number; taskMs: number; heapKB: number }

const configFile = fileURLToPath(new URL("../demo.config.ts", import.meta.url))
const RUNS = 5
const ports = { production: 6122, off: 6123 }
const servers: PreviewServer[] = []

function countCalls() {
  const counts: Record<string, number> = {}
  const bump = (key: string) => (counts[key] = (counts[key] ?? 0) + 1)
  const wrap = <T extends object>(target: T, key: keyof T & string, label: string) => {
    const original = target[key] as unknown as (...args: unknown[]) => unknown
    ;(target as Record<string, unknown>)[key] = function (this: unknown, ...args: unknown[]) {
      bump(label)
      return original.apply(this, args)
    }
  }
  const Observer = window.MutationObserver
  window.MutationObserver = class extends Observer {
    constructor(callback: MutationCallback) {
      bump("MutationObserver")
      super(callback)
    }
  }
  wrap(EventTarget.prototype, "addEventListener", "addEventListener")
  wrap(window, "setInterval", "setInterval")
  wrap(window, "requestAnimationFrame", "requestAnimationFrame")
  ;(window as unknown as { __counts: Record<string, number> }).__counts = counts
  ;(window as unknown as { __longTasks: number }).__longTasks = 0
  new PerformanceObserver((list) => {
    ;(window as unknown as { __longTasks: number }).__longTasks += list.getEntries().length
  }).observe({ type: "longtask", buffered: true })
}

async function sample(page: Page, port: number): Promise<Sample> {
  await page.addInitScript(countCalls)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Performance.enable")
  await page.goto(`http://localhost:${port}/transactions`)
  await page.getByRole("table").waitFor()
  await page.waitForTimeout(500)
  await page.getByRole("combobox", { name: "Transaction type" }).click({ timeout: 10_000 })
  await page.getByRole("option").nth(1).click({ timeout: 10_000 })
  await page.mouse.wheel(0, 2000)
  await page.waitForTimeout(1000)
  const { metrics } = await cdp.send("Performance.getMetrics")
  const metric = (name: string) => metrics.find((entry) => entry.name === name)?.value ?? 0
  const state = await page.evaluate(() => {
    const probe = window as unknown as { __counts: Record<string, number>; __longTasks: number; agentUI?: unknown }
    return { counts: { ...probe.__counts }, longTasks: probe.__longTasks, bridge: probe.agentUI !== undefined }
  })
  expect(state.bridge).toBe(port === ports.production)
  return {
    counts: state.counts,
    longTasks: state.longTasks,
    scriptMs: metric("ScriptDuration") * 1000,
    taskMs: metric("TaskDuration") * 1000,
    heapKB: metric("JSHeapUsedSize") / 1024,
  }
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

test.beforeAll(async () => {
  for (const [mode, port] of Object.entries(ports)) {
    await build({ configFile, mode, logLevel: "silent" })
    servers.push(await preview({ configFile, mode, logLevel: "silent", preview: { port, strictPort: true } }))
  }
})

test.afterAll(async () => {
  for (const server of servers) await server.close()
})

test("the bridge adds no listeners, observers or measurable work to a page no agent is using", async ({ browser }) => {
  test.setTimeout(180_000)
  const results: Record<string, Sample[]> = { production: [], off: [] }
  for (let run = 0; run < RUNS; run++) {
    for (const [mode, port] of Object.entries(ports)) {
      const context = await browser.newContext()
      results[mode].push(await sample(await context.newPage(), port))
      await context.close()
    }
  }
  const summary = Object.fromEntries(
    Object.entries(results).map(([mode, samples]) => [
      mode === "production" ? "with plugin" : "without plugin",
      {
        counts: samples[0].counts,
        longTasks: median(samples.map((each) => each.longTasks)),
        scriptMs: Math.round(median(samples.map((each) => each.scriptMs))),
        taskMs: Math.round(median(samples.map((each) => each.taskMs))),
        heapKB: Math.round(median(samples.map((each) => each.heapKB))),
        scriptMsAll: samples.map((each) => Math.round(each.scriptMs)),
      },
    ])
  )
  console.log(JSON.stringify(summary, null, 2))
  for (let run = 0; run < RUNS; run++) expect(results.production[run].counts).toEqual(results.off[run].counts)
})
