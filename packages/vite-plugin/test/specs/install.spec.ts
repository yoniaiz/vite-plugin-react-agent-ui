import { cpSync, mkdirSync, realpathSync, rmSync, symlinkSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import react from "@vitejs/plugin-react"
import { build, createServer, preview, type InlineConfig, type PreviewServer, type ViteDevServer } from "vite"
import type { RunResult } from "@agent-ui/types"
import agentUI from "../../src/index.ts"

type Probe = Window & { agentUI: { call(name: string, input?: unknown): Promise<unknown> } }

const here = path.dirname(fileURLToPath(import.meta.url))
const PACKAGE_DIR = path.resolve(here, "../..")
const FIXTURE = path.join(PACKAGE_DIR, "fixtures/symlinks")
const APP = path.join(PACKAGE_DIR, "test-output/symlinks-app")
const ports = { dev: 6142, preview: 6143 }

const run = (page: Page, script: string) =>
  page.evaluate((script) => (window as unknown as Probe).agentUI.call("run", { script }), script) as Promise<RunResult>

function packageDir(name: string, from: string) {
  return realpathSync(path.dirname(createRequire(from).resolve(`${name}/package.json`)))
}

function linkedApp() {
  rmSync(APP, { recursive: true, force: true })
  cpSync(FIXTURE, APP, { recursive: true })
  const modules = path.join(APP, "node_modules")
  mkdirSync(path.join(modules, "@agent-ui"), { recursive: true })
  const own = path.join(PACKAGE_DIR, "package.json")
  const reactDom = packageDir("react-dom", own)
  const links = {
    react: packageDir("react", own),
    "react-dom": reactDom,
    scheduler: packageDir("scheduler", path.join(reactDom, "package.json")),
    "@agent-ui/vite-plugin": PACKAGE_DIR,
  }
  for (const [name, target] of Object.entries(links)) symlinkSync(target, path.join(modules, name), "dir")
}

const config = (): InlineConfig => ({
  configFile: false,
  root: APP,
  logLevel: "silent",
  plugins: [react(), agentUI()],
  resolve: { preserveSymlinks: true, dedupe: ["react", "react-dom"] },
})

async function works(page: Page, url: string) {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto(url)
  await page.getByRole("heading", { name: "Profile" }).waitFor()
  const result = await run(page, 'await fill("Display name", "Ada")\nawait press("Save")\nreturn await see()')
  expect(result.error).toBeUndefined()
  await expect(page.locator("output")).toHaveText("Ada")
  expect(errors).toEqual([])
}

async function renders(page: Page, url: string) {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto(url)
  await page.getByRole("heading", { name: "Profile" }).waitFor()
  const view = await run(page, 'return await render("<Note tone=\\"info\\">From the agent</Note>", { title: "Agent note" })')
  expect(view.error).toBeUndefined()
  await expect(page.getByText("From the agent")).toBeVisible()
  expect(errors).toEqual([])
}

test.describe("an app with resolve.preserveSymlinks that reaches the plugin through a linked node_modules", () => {
  let dev: ViteDevServer
  let served: PreviewServer

  test.beforeAll(async () => {
    linkedApp()
    dev = await createServer({ ...config(), server: { port: ports.dev, strictPort: true } })
    await dev.listen()
    await build({ ...config(), build: { outDir: path.join(APP, "dist"), emptyOutDir: true } })
    served = await preview({ ...config(), build: { outDir: path.join(APP, "dist") }, preview: { port: ports.preview, strictPort: true } })
  })

  test.afterAll(async () => {
    await dev?.close()
    await served?.close()
    rmSync(APP, { recursive: true, force: true })
  })

  test("the bridge loads and acts in dev", async ({ page }) => {
    await works(page, `http://localhost:${ports.dev}/`)
  })

  test("the bridge loads and acts in a production build", async ({ page }) => {
    await works(page, `http://localhost:${ports.preview}/`)
  })

  // Rendering is phase 2 and not wired in: see specs/agent-ui/phase-2-rendering.md.
  test.skip("the renderer loads and draws in dev and in a production build", async ({ page }) => {
    await renders(page, `http://localhost:${ports.dev}/`)
    await renders(page, `http://localhost:${ports.preview}/`)
  })
})
