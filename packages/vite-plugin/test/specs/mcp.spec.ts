import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import type { AddressInfo } from "node:net"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client"
import { expect, test, type Page } from "@playwright/test"
import react from "@vitejs/plugin-react"
import { build, createServer, type InlineConfig, type ViteDevServer } from "vite"
import agentUI from "../../src/index.ts"

type ToolText = { content: { type: string; text: string }[]; isError?: boolean }

const here = path.dirname(fileURLToPath(import.meta.url))
const configFile = path.join(here, "../vite.config.ts")
const appRoot = path.join(here, "../app")
const endpoint = (port: number) => `http://localhost:${port}/__agent-ui/mcp`
const FILL = 'await fill("Project name", "Atlas"); await choose("Plan", "Team"); await toggle("Alerts", true); await press("Save"); return "saved"'

let server: ViteDevServer
let PORT = 0
let cacheDir = ""

async function start(config: InlineConfig = { configFile }) {
  const started = await createServer({ cacheDir, ...config, logLevel: "silent", server: { port: 0 } })
  await started.listen()
  return { started, port: (started.httpServer!.address() as AddressInfo).port }
}

async function connect(port = PORT) {
  const client = new Client({ name: "agent-ui-test", version: "1.0.0" })
  await client.connect(new StreamableHTTPClientTransport(new URL(endpoint(port))))
  return client
}

async function open(page: Page) {
  await page.goto(`http://localhost:${PORT}/`)
  await page.waitForSelector("body[data-mounted]")
  await page.waitForFunction(() => !!(window as { agentUI?: unknown }).agentUI)
  await page.waitForTimeout(300)
}

const text = (result: unknown) => (result as ToolText).content.map((part) => part.text).join("")

test.describe.configure({ mode: "serial" })

test.beforeAll(async () => {
  mkdirSync(path.join(here, "../../test-output"), { recursive: true })
  cacheDir = mkdtempSync(path.join(here, "../../test-output/mcp-cache-"))
  ;({ started: server, port: PORT } = await start())
})

test.afterAll(async () => {
  await server?.close()
  if (cacheDir) rmSync(cacheDir, { recursive: true, force: true })
})

test("with no tab open, listing and calling say to open the app", async () => {
  const client = await connect()
  await expect(client.listTools()).rejects.toThrow("No browser tab of this app is open")
  const result = await client.callTool({ name: "run", arguments: { script: FILL } })
  expect((result as ToolText).isError).toBe(true)
  expect(text(result)).toContain(`Open http://localhost:${PORT}/ in a browser`)
  await client.close()
})

test("the tools are the open page's tools, and a call runs in that tab", async ({ page }) => {
  await open(page)
  const client = await connect()
  const { tools } = await client.listTools()
  const listed = await page.evaluate(() => (window as unknown as { agentUI: { tools: { name: string; description: string }[] } }).agentUI.tools)
  expect(tools.map((tool) => [tool.name, tool.description])).toEqual(listed.map((tool) => [tool.name, tool.description]))
  expect(tools.map((tool) => tool.name)).toEqual(["run", "see_screen", "find"])

  const result = await client.callTool({ name: "run", arguments: { script: FILL } })
  expect((result as ToolText).isError).toBeUndefined()
  expect(JSON.parse(text(result))).toMatchObject({ ok: true, value: "saved" })
  await expect(page.getByTestId("saved")).toHaveText(JSON.stringify({ name: "Atlas", plan: "Team", alerts: true }))

  const screen = await client.callTool({ name: "see_screen", arguments: {} })
  expect(text(screen)).toContain("Project name")
  await client.close()
})

test("the tools are still listed after the tab closes, and a call then says to open the app", async ({ page }) => {
  await open(page)
  await page.close()
  await new Promise((resolve) => setTimeout(resolve, 300))
  const client = await connect()
  expect((await client.listTools()).tools.map((tool) => tool.name)).toEqual(["run", "see_screen", "find"])
  const result = await client.callTool({ name: "run", arguments: { script: FILL } })
  expect((result as ToolText).isError).toBe(true)
  expect(text(result)).toContain("No browser tab of this app is open")
  await client.close()
})

test("a step on a control that needs a person is refused with the app's sentence", async ({ page }) => {
  await open(page)
  await page.evaluate(() => {
    const zone = document.createElement("div")
    zone.setAttribute("data-agent-confirm", "Deletes the project for good.")
    zone.innerHTML = '<button type="button" onclick="window.__deleted = true">Delete project</button>'
    document.body.append(zone)
  })
  const client = await connect()
  const result = await client.callTool({ name: "run", arguments: { script: 'await press("Delete project")' } })
  expect((result as ToolText).isError).toBe(true)
  expect(text(result)).toContain("needs a person: Deletes the project for good.")
  expect(await page.evaluate(() => (window as { __deleted?: boolean }).__deleted ?? false)).toBe(false)
  await client.close()
})

test("cancelling the MCP request stops the call in the page", async ({ page }) => {
  await open(page)
  await page.evaluate(() => {
    const probe = window as unknown as { __asked: string[]; __ended: string[]; agentUI: { setApprover(fn: unknown): void } }
    probe.__asked = []
    probe.__ended = []
    probe.agentUI.setApprover((request: { source: string }, { signal }: { signal: AbortSignal }) => {
      probe.__asked.push(request.source)
      return new Promise<boolean>((resolve) =>
        signal.addEventListener("abort", () => {
          probe.__ended.push("aborted")
          resolve(false)
        })
      )
    })
  })
  const client = await connect()
  const controller = new AbortController()
  const call = client.callTool({ name: "run", arguments: { script: FILL } }, { signal: controller.signal })
  await expect.poll(() => page.evaluate(() => (window as unknown as { __asked: string[] }).__asked)).toEqual(["mcp"])
  controller.abort()
  await expect(call).rejects.toThrow()
  await expect.poll(() => page.evaluate(() => (window as unknown as { __ended: string[] }).__ended)).toEqual(["aborted"])
  await expect(page.getByTestId("saved")).toHaveText("")
  await client.close()
})

test("a tab that closes during a call ends the call with an error", async ({ page }) => {
  await open(page)
  await page.evaluate(() =>
    (window as unknown as { agentUI: { setApprover(fn: unknown): void } }).agentUI.setApprover(() => new Promise<boolean>(() => {}))
  )
  const client = await connect()
  const call = client.callTool({ name: "run", arguments: { script: FILL } })
  await page.waitForTimeout(500)
  await page.close()
  const result = await call
  expect((result as ToolText).isError).toBe(true)
  expect(text(result)).toContain("The browser tab closed or reloaded during the call")
  await client.close()
})

test("a request from another origin is refused", async () => {
  const response = await fetch(endpoint(PORT), {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", origin: "http://evil.example" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  })
  expect(response.status).toBe(403)
})

test("mcp: false serves no endpoint and adds no page script", async ({ page }) => {
  const { started: off, port: OFF_PORT } = await start({ configFile: false, root: appRoot, plugins: [react(), agentUI({ mcp: false })] })
  try {
    const html = await (await fetch(`http://localhost:${OFF_PORT}/`)).text()
    expect(html).not.toContain("mcp-page")
    await page.goto(`http://localhost:${OFF_PORT}/`)
    await page.waitForSelector("body[data-mounted]")
    const response = await fetch(endpoint(OFF_PORT), {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    })
    expect(response.headers.get("content-type") ?? "").not.toContain("json")
  } finally {
    await off.close()
  }
})

test("a production build has no MCP code", async () => {
  const outDir = path.join(here, "../../test-output/mcp-production")
  await build({ configFile, mode: "production", logLevel: "silent", build: { outDir, emptyOutDir: true } })
  const files = [path.join(outDir, "index.html"), ...readdirSync(path.join(outDir, "assets")).map((file) => path.join(outDir, "assets", file))]
  for (const file of files.filter(existsSync)) {
    const content = readFileSync(file, "utf8")
    expect(content).not.toContain("mcp-page")
    expect(content).not.toContain("agent-ui:mcp")
  }
})
