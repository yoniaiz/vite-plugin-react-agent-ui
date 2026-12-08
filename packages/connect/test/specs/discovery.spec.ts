import { existsSync, readFileSync, rmSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { build, createServer, type ViteDevServer } from "vite"
import react from "@vitejs/plugin-react"
import agentUI from "../../../vite-plugin/src/index.ts"

const FIXTURES = fileURLToPath(new URL("../../../../apps/connect-examples/discovery", import.meta.url))
const PORT = 6320
const OWN = "# Own shop\n\n> The app wrote this file itself.\n"

async function serve(name: string, port: number): Promise<ViteDevServer> {
  const server = await createServer({
    root: path.join(FIXTURES, name),
    configFile: false,
    logLevel: "error",
    cacheDir: path.join(FIXTURES, name, "node_modules/.vite"),
    plugins: [react(), agentUI({ readiness: false })],
    server: { port, strictPort: true },
  })
  await server.listen()
  return server
}

test.describe("discovery pointer", () => {
  test("dev: the page carries the meta pointer and a describedby link, and /llms.txt says how to use the tools", async ({ page }) => {
    const server = await serve("plain-app", PORT)
    try {
      await page.goto(`http://localhost:${PORT}/`)
      const meta = await page.locator('meta[name="agent-ui"]').getAttribute("content")
      expect(meta).toContain("window.agentUI")
      expect(await page.locator('link[rel="describedby"]').getAttribute("href")).toBe("/llms.txt")
      expect(await page.evaluate(() => typeof (window as { agentUI?: { call?: unknown } }).agentUI?.call)).toBe("function")
      const response = await page.request.get(`http://localhost:${PORT}/llms.txt`)
      expect(response.headers()["content-type"]).toContain("text/markdown")
      const text = await response.text()
      expect(text.startsWith("# Fixture shop\n\n> ")).toBe(true)
      expect(text).toContain("### Agent tools")
      expect(text).toContain("await window.agentUI.call(name, input)")
      expect(text).not.toMatch(/^## /m)
    } finally {
      await server.close()
    }
  })

  test("dev: an app's own llms.txt is served untouched and gets no extra link", async ({ page }) => {
    const server = await serve("own-llms", PORT + 1)
    try {
      await page.goto(`http://localhost:${PORT + 1}/`)
      expect(await page.locator('meta[name="agent-ui"]').count()).toBe(1)
      expect(await page.locator('link[rel="describedby"]').count()).toBe(0)
      expect(await (await page.request.get(`http://localhost:${PORT + 1}/llms.txt`)).text()).toBe(OWN)
    } finally {
      await server.close()
    }
  })

  test("build: llms.txt is written only when the app has none, and the built page carries the pointer", async () => {
    test.setTimeout(120_000)
    for (const name of ["plain-app", "own-llms"]) {
      const root = path.join(FIXTURES, name)
      const outDir = path.join(root, "dist")
      rmSync(outDir, { recursive: true, force: true })
      await build({
        root,
        configFile: false,
        logLevel: "error",
        cacheDir: path.join(root, "node_modules/.vite"),
        plugins: [react(), agentUI({ readiness: false })],
        build: { outDir },
      })
      const html = readFileSync(path.join(outDir, "index.html"), "utf8")
      expect(html).toContain('<meta name="agent-ui"')
      const llms = readFileSync(path.join(outDir, "llms.txt"), "utf8")
      if (name === "own-llms") {
        expect(llms).toBe(OWN)
        expect(html).not.toContain('rel="describedby"')
      } else {
        expect(llms).toContain("### Agent tools")
        expect(html).toContain('rel="describedby"')
      }
      expect(existsSync(path.join(outDir, "llms.txt"))).toBe(true)
      rmSync(outDir, { recursive: true, force: true })
    }
  })
})
