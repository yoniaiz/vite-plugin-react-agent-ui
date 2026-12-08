import { spawn, spawnSync } from "node:child_process"
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(process.env.PROOF_APPS ?? path.join(import.meta.dirname, "../../../agent-ui-proof-apps"))

const toolchain = {
  COREPACK_HOME: path.join(root, ".corepack"),
  YARN_GLOBAL_FOLDER: path.join(root, ".yarn-global"),
  COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
  CYPRESS_INSTALL_BINARY: "0",
  NODE_USE_SYSTEM_CA: "1",
  BROWSER: "none",
}

const PLUGIN_PACKAGE = process.env.AGENT_UI_PLUGIN ?? path.resolve(import.meta.dirname, "../../packages/vite-plugin")
const ACTUAL_UA = "playwright"
const POSTERS_API = /demo\.api\.marmelab\.com/

const apps = {
  actual: {
    name: "Actual Budget",
    repo: path.join(root, "actual"),
    viteConfig: "packages/desktop-client/vite.config.mts",
    port: 6733,
    host: "127.0.0.1",
    install: [
      { cwd: ".", cmd: "corepack", args: ["yarn", "install", "--immutable"], when: "node_modules" },
      {
        cwd: ".",
        cmd: "corepack",
        args: ["yarn", "workspace", "plugins-service", "build-dev"],
        when: "packages/plugins-service/dist/plugin-sw.js",
      },
    ],
    start: (port) => ({
      cwd: "packages/desktop-client",
      cmd: "corepack",
      args: ["yarn", "vite", "--mode=browser", "--host", "127.0.0.1", "--strictPort"],
      env: { PORT: String(port), REACT_APP_BACKEND_WORKER_HASH: "dev" },
    }),
    contextOptions: { userAgent: ACTUAL_UA },
    note: {
      text: "To add a transaction, press Add New: a draft row opens at the top of the register. Press each of its cells (Date, Payee, Notes, Category, Payment) to type into it, then press the row's Add button; dates are typed as MM/DD/YYYY.",
      place: ({ text }) => {
        let pending = false
        const place = () => {
          pending = false
          const table = document.querySelector('[data-testid="transaction-table"]')
          const add = [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Add New")
          if (!table || !add) return
          let at = table.parentElement
          while (at && !at.contains(add)) at = at.parentElement
          if (at && at.getAttribute("data-agent-note") !== text) at.setAttribute("data-agent-note", text)
        }
        new MutationObserver(() => {
          if (pending) return
          pending = true
          queueMicrotask(place)
        }).observe(document, { subtree: true, childList: true })
      },
    },
    async prepare() {},
    async seed(page, base) {
      await page.goto(`${base}/`)
      await page.getByRole("button", { name: "Try the demo", exact: true }).click({ timeout: 120_000 })
      await page.waitForURL(/\/budget$/, { timeout: 120_000 })
      await page.waitForFunction(() => typeof window.$query === "function" && typeof window.$send === "function")
    },
    async snapshot(page) {
      return page.evaluate(async () => {
        const { $query, $q, $send } = window
        const all = async (table, fields) => (await $query($q(table).select(fields))).data
        const byName = (rows) => Object.fromEntries(rows.map((row) => [row.name, row.id]))
        const accounts = await all("accounts", ["id", "name", "closed", "tombstone"])
        const transactions = (await $query($q("transactions").options({ splits: "none" }).select(["id", "account"]))).data
        const perAccount = {}
        for (const row of transactions) perAccount[row.account] = (perAccount[row.account] ?? 0) + 1
        return {
          accounts: byName(accounts),
          payees: byName(await all("payees", ["id", "name"])),
          categories: byName(await all("categories", ["id", "name"])),
          schedules: byName(await all("schedules", ["id", "name"])),
          transactionCount: transactions.length,
          perAccount,
          rules: await $send("rules-get"),
        }
      })
    },
  },

  shadcn: {
    name: "shadcn-admin",
    repo: path.join(root, "shadcn-admin"),
    viteConfig: "vite.config.ts",
    port: 6731,
    host: "localhost",
    install: [
      {
        cwd: ".",
        cmd: "sh",
        args: ["-c", "pnpm install --frozen-lockfile && git checkout -- pnpm-lock.yaml"],
        when: "node_modules",
      },
    ],
    start: (port) => ({
      cwd: ".",
      cmd: "./node_modules/.bin/vite",
      args: ["--port", String(port), "--strictPort"],
      env: {},
    }),
    contextOptions: {},
    async prepare(context, record) {
      await context.exposeBinding("__proofToast", (_source, toast) => record.toasts.push(toast))
      await context.addInitScript(() => {
        const seen = new WeakSet()
        const read = (node) => {
          if (seen.has(node)) return
          const title = node.querySelector("[data-title]")?.textContent?.trim() ?? ""
          if (!title) return
          seen.add(node)
          const code = node.querySelector("[data-description] pre")?.textContent ?? null
          let payload = null
          try {
            payload = code === null ? null : JSON.parse(code)
          } catch {}
          window.__proofToast({ at: Date.now(), title, text: node.textContent ?? "", payload })
        }
        const scan = () => document.querySelectorAll("[data-sonner-toast]").forEach(read)
        new MutationObserver(scan).observe(document, { subtree: true, childList: true, characterData: true })
      })
    },
    async seed(page, base) {
      await page.goto(`${base}/`)
      await page.waitForLoadState("networkidle")
    },
    async snapshot(page) {
      return page.evaluate(async () => {
        const { users } = await import("/src/features/users/data/users.ts")
        const { tasks } = await import("/src/features/tasks/data/tasks.ts")
        return { users, tasks }
      })
    },
  },

  posters: {
    name: "Posters Galore",
    repo: path.join(root, "react-admin"),
    viteConfig: "examples/demo/vite.config.ts",
    port: 6732,
    host: "localhost",
    install: [{ cwd: ".", cmd: "corepack", args: ["yarn", "install", "--immutable"], when: "node_modules" }],
    start: (port) => ({
      cwd: "examples/demo",
      cmd: "corepack",
      args: ["yarn", "dev", "--port", String(port), "--strictPort"],
      env: {},
    }),
    contextOptions: {},
    async prepare(context, record) {
      await context.route(POSTERS_API, (route) => {
        record.blocked.push(route.request().url())
        return route.abort()
      })
      await context.addInitScript(() => {
        if (!localStorage.getItem("username")) localStorage.setItem("username", "proof")
      })
    },
    async seed(page, base) {
      await page.goto(`${base}/#/`)
      await page.waitForFunction(
        () => Boolean(navigator.serviceWorker?.controller) && Boolean(window.restServer?.database),
        null,
        { timeout: 60_000 }
      )
    },
    async snapshot(page) {
      return page.evaluate(() => {
        const db = window.restServer.database
        return {
          reviews: db.getAll("reviews").map(({ id, status, rating }) => ({ id, status, rating })),
          customerCount: db.getCount("customers"),
          poster0: db.getOne("products", 0),
        }
      })
    },
  },
}

function installApp(app, log) {
  for (const step of app.install) {
    if (existsSync(path.join(app.repo, step.when))) continue
    log(`${app.name}: ${step.cmd} ${step.args.join(" ")}`)
    const result = spawnSync("timeout", ["900", step.cmd, ...step.args], {
      cwd: path.join(app.repo, step.cwd),
      env: { ...process.env, ...toolchain },
      stdio: "inherit",
    })
    if (result.status !== 0) throw new Error(`${app.name}: install step failed: ${step.cmd} ${step.args.join(" ")}`)
  }
}

const answers = (url) =>
  fetch(url, { signal: AbortSignal.timeout(5000) }).then(
    (response) => response.ok,
    () => false
  )

async function startApp(app, log) {
  const base = `http://${app.host}:${app.port}`
  if (await answers(base)) throw new Error(`${app.name}: port ${app.port} is already taken; stop what holds it first.`)
  installApp(app, log)
  const { cwd, cmd, args, env } = app.start(app.port)
  log(`${app.name}: starting on ${base}`)
  const child = spawn(cmd, args, {
    cwd: path.join(app.repo, cwd),
    env: { ...process.env, ...toolchain, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  })
  let output = ""
  child.stdout.on("data", (chunk) => (output = (output + chunk).slice(-4000)))
  child.stderr.on("data", (chunk) => (output = (output + chunk).slice(-4000)))
  const stop = () => {
    try {
      process.kill(-child.pid, "SIGTERM")
    } catch {}
  }
  for (let tries = 0; tries < 240; tries++) {
    if (child.exitCode !== null) throw new Error(`${app.name} exited while starting:\n${output}`)
    if (await answers(base)) {
      await new Promise((resolve) => setTimeout(resolve, 500))
      return { base, stop }
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  stop()
  throw new Error(`${app.name} did not answer on ${base} within 2 minutes:\n${output}`)
}

function addPlugin(app) {
  const started = Date.now()
  const file = path.join(app.repo, app.viteConfig)
  const original = readFileSync(file, "utf8")
  const lines = original.split("\n")
  const lastImport = lines.findLastIndex((line) => /^import .* from ['"][^'"]+['"];?$/.test(line))
  const pluginAt = lines.findIndex((line) => /^\s*react\(\),\s*$/.test(line))
  if (lastImport < 0 || pluginAt < 0) throw new Error(`${app.name}: no import line or react() plugin line in ${app.viteConfig}`)
  const semi = lines[lastImport].endsWith(";") ? ";" : ""
  const quote = lines[lastImport].includes("'") ? "'" : '"'
  const indent = lines[pluginAt].match(/^\s*/)[0]
  const edited = [...lines]
  edited.splice(pluginAt + 1, 0, `${indent}agentUI(),`)
  edited.splice(lastImport + 1, 0, `import agentUI from ${quote}vite-plugin-react-agent-ui${quote}${semi}`)

  const modules = path.join(path.dirname(file), "node_modules")
  const link = path.join(modules, "vite-plugin-react-agent-ui")
  const madeModules = !existsSync(modules)
  if (madeModules) mkdirSync(modules, { recursive: true })
  if (existsSync(link)) throw new Error(`${app.name}: ${link} already exists`)
  symlinkSync(PLUGIN_PACKAGE, link, "dir")
  writeFileSync(file, edited.join("\n"))

  const diff = spawnSync("git", ["-C", app.repo, "diff", "--", app.viteConfig], { encoding: "utf8" }).stdout
  const numstat = spawnSync("git", ["-C", app.repo, "diff", "--numstat", "--", app.viteConfig], { encoding: "utf8" }).stdout.trim()
  const [added, removed] = numstat.split(/\s+/).map(Number)
  let restored = false
  const remove = () => {
    if (restored) return
    restored = true
    writeFileSync(file, original)
    try {
      if (lstatSync(link).isSymbolicLink()) unlinkSync(link)
    } catch {}
    if (madeModules && existsSync(modules) && readdirSync(modules).length === 0) rmdirSync(modules)
  }
  return {
    file: app.viteConfig,
    link: path.relative(app.repo, link),
    linkTarget: PLUGIN_PACKAGE,
    linesAdded: added,
    linesRemoved: removed,
    diff,
    ms: Date.now() - started,
    remove,
  }
}

function appCommit(app) {
  const head = spawnSync("git", ["-C", app.repo, "rev-parse", "HEAD"], { encoding: "utf8" })
  const status = spawnSync("git", ["-C", app.repo, "status", "--short"], { encoding: "utf8" })
  return { commit: head.stdout.trim(), clean: status.stdout.trim() === "" }
}

export { addPlugin, appCommit, apps, PLUGIN_PACKAGE, startApp }
