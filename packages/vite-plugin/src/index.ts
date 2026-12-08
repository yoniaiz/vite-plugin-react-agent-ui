import path from "node:path"
import { fileURLToPath } from "node:url"
import { createCodeReader, type CodeReader } from "@agent-ui/code-reader"
import { liveTransform } from "@agent-ui/live"
import type { AppMapData } from "@agent-ui/types"
import type { Plugin, ResolvedConfig, ViteDevServer } from "vite"
import { emptyMap, pageMap } from "./app-map.ts"
import { bundleRuntime } from "./bundle.ts"
import { discovery } from "./discovery.ts"
import { mcp } from "./mcp.ts"
import { buildSummary, readinessFacts, recordSeen } from "./readiness.ts"

type AgentUIOptions = {
  enabled?: boolean
  timeout?: number
  webmcp?: boolean
  readiness?: boolean
  mcp?: boolean
}

type RuntimeOptions = {
  timeout?: number
  webmcp: boolean
}

const NAME = "agent-ui"
const RUNTIME_URL = "/@agent-ui/runtime"
const CORE_ID = "virtual:agent-ui/core"
const READINESS_ID = "virtual:agent-ui/readiness"
const RESOLVED_READINESS_ID = `\0${READINESS_ID}`
const READINESS_EVENT = "agent-ui:readiness"
const READINESS_FACTS_EVENT = "agent-ui:readiness-facts"
const OPTIONS_ID = "virtual:agent-ui/options"
const RESOLVED_OPTIONS_ID = `\0${OPTIONS_ID}`
const MAP_ID = "virtual:agent-ui/app-map"
const RESOLVED_MAP_ID = `\0${MAP_ID}`
const MAP_EVENT = "agent-ui:app-map"
const SOURCE_FILE = /\.[cm]?[jt]sx?$/
const UPDATE_DELAY_MS = 50
const RUNTIME_FILE = fileURLToPath(new URL(import.meta.url.endsWith(".ts") ? "./runtime.ts" : "./runtime.js", import.meta.url))

function runtimeOptions(options: AgentUIOptions): RuntimeOptions {
  const { timeout } = options
  if (timeout !== undefined && !(typeof timeout === "number" && timeout > 0 && Number.isFinite(timeout))) {
    throw new Error(`agentUI: timeout must be a number of milliseconds above 0, not ${JSON.stringify(timeout)}.`)
  }
  return { ...(timeout !== undefined ? { timeout } : {}), webmcp: options.webmcp ?? true }
}

function agentUI(options: AgentUIOptions = {}): Plugin[] {
  if (options.enabled === false) return [{ name: NAME }]
  const runtime = runtimeOptions(options)
  let config: ResolvedConfig | undefined
  let reader: CodeReader | null = null
  let read: { from: ReturnType<CodeReader["map"]>; map: AppMapData } | null = null
  let core: ReturnType<typeof bundleRuntime> | null = null
  const readiness = options.readiness ?? true

  const runtimeCore = () => (core ??= bundleRuntime(config!.cacheDir, config!.command === "build" ? "production" : "development"))

  const facts = () => {
    let map = null
    try {
      map = reader?.map() ?? null
    } catch {}
    return readinessFacts(map, config?.base ?? "/")
  }

  const readinessModule = async () => {
    const page = config?.command === "serve" && readiness ? (await runtimeCore()).readiness : null
    if (!page) return "export default null"
    return [
      `import { createReadiness } from ${JSON.stringify(page)}`,
      `const readiness = createReadiness(${JSON.stringify(facts())}, (report) => import.meta.hot?.send(${JSON.stringify(READINESS_EVENT)}, report))`,
      `import.meta.hot?.on(${JSON.stringify(READINESS_FACTS_EVENT)}, (facts) => readiness.update(facts))`,
      "export default readiness",
    ].join("\n")
  }

  const appMap = (): AppMapData => {
    const base = config?.base ?? "/"
    if (!reader) return emptyMap(base, "the code reader has not started")
    try {
      const from = reader.map()
      if (read?.from !== from) read = { from, map: pageMap(from, base) }
      return read.map
    } catch (error) {
      config?.logger.warn(`[agent-ui] the app map could not be read: ${(error as Error).message}`)
      return emptyMap(base, (error as Error).message)
    }
  }

  const watch = (server: ViteDevServer) => {
    const root = path.resolve(server.config.root)
    const watched = (file: string) => SOURCE_FILE.test(file) && file.startsWith(root + path.sep)
    const changed = new Set<string>()
    let timer: ReturnType<typeof setTimeout> | undefined
    const flush = () => {
      const files = [...changed]
      changed.clear()
      if (!reader || !files.length) return
      try {
        reader.update(files)
      } catch (error) {
        server.config.logger.warn(`[agent-ui] the app map could not be updated: ${(error as Error).message}`)
        return
      }
      const mapModule = server.moduleGraph.getModuleById(RESOLVED_MAP_ID)
      if (mapModule) server.moduleGraph.invalidateModule(mapModule)
      server.ws.send({ type: "custom", event: MAP_EVENT, data: appMap() })
      if (readiness && server.moduleGraph.getModuleById(RESOLVED_READINESS_ID)) {
        server.ws.send({ type: "custom", event: READINESS_FACTS_EVENT, data: facts() })
      }
    }
    if (readiness) server.ws.on(READINESS_EVENT, (report) => recordSeen(server.config.cacheDir, report))
    server.watcher.on("all", (event, file) => {
      if (event !== "add" && event !== "change" && event !== "unlink") return
      const absolute = path.resolve(file)
      if (!watched(absolute) || absolute.includes(`${path.sep}node_modules${path.sep}`)) return
      changed.add(absolute)
      clearTimeout(timer)
      timer = setTimeout(flush, UPDATE_DELAY_MS)
    })
  }

  const main: Plugin = {
    name: NAME,
    config: () => ({ resolve: { dedupe: ["react", "react-dom"] } }),
    configResolved(resolved) {
      config = resolved
    },
    buildStart() {
      runtimeCore().catch(() => {})
      reader ??= createCodeReader({ root: config!.root })
    },
    configureServer: watch,
    closeBundle() {
      if (config?.command !== "build") return
      if (readiness) config.logger.info(`\n[agent-ui] ${buildSummary(config.cacheDir).join("\n")}`)
      reader?.dispose()
      reader = null
      read = null
    },
    async resolveId(id) {
      if (id === RUNTIME_URL) return RUNTIME_FILE
      if (id === CORE_ID) return (await runtimeCore()).core
      if (id === READINESS_ID) return RESOLVED_READINESS_ID
      if (id === OPTIONS_ID) return RESOLVED_OPTIONS_ID
      if (id === MAP_ID) return RESOLVED_MAP_ID
      return null
    },
    async load(id) {
      if (id === RESOLVED_OPTIONS_ID) return `export default ${JSON.stringify({ ...runtime, appMap: appMap().screens.length > 0 })}`
      if (id === RESOLVED_READINESS_ID) return readinessModule()
      if (id === RESOLVED_MAP_ID) return `export default ${JSON.stringify(appMap())}`
      return null
    },
    transformIndexHtml: {
      order: "pre",
      handler: () => [{ tag: "script", attrs: { type: "module", src: RUNTIME_URL }, injectTo: "head-prepend" }],
    },
  }

  return [liveTransform({ reader: () => reader }) as Plugin, main, discovery(), ...(options.mcp === false ? [] : [mcp()])]
}

export default agentUI
export type { AgentUIOptions }
