import type {
  AgentChange,
  LiveSource,
  Approve,
  CallOptions,
  FindResult,
  OperateResult,
  PreviewResult,
  RunResult,
  AppMapData,
  SeeAppResult,
  ScreenResult,
  ToolDescription,
  UndoResult,
} from "@agent-ui/types"
import { DEFAULT_TIMEOUT_MS, pass, STOPPED } from "./gate"
import type { Turn, Undoable } from "./runner"
import { hasMap, setMapSource, type MapSource } from "./map-source"
import { hasLive, setLiveSource } from "./live-source"
import { appTools, liveRun, run, stepsTools, tools } from "./tools"
import { registerWebMCP, WEBMCP_SOURCE } from "./webmcp"

type BridgeOptions = {
  approve?: Approve | null
  timeout?: number
  webmcp?: boolean
  appMap?: MapSource | null
  live?: LiveSource | null
}

type Listener = (change: AgentChange) => void

type Bridge = {
  tools: readonly ToolDescription[]
  run(input: unknown, options?: CallOptions): Promise<RunResult>
  operate(input: unknown, options?: CallOptions): Promise<OperateResult>
  see_screen(input?: unknown, options?: CallOptions): Promise<ScreenResult>
  find(input: unknown, options?: CallOptions): Promise<FindResult>
  see_app(input?: unknown, options?: CallOptions): Promise<SeeAppResult>
  setAppMap(map: AppMapData | null): void
  call(name: string, input?: unknown, options?: CallOptions): Promise<unknown>
  preview(input: unknown): Promise<PreviewResult>
  undo(): Promise<UndoResult>
  subscribe(listener: Listener): () => void
  setApprover(approve: Approve | null): void
  registerWebMCP(): () => void
  stop(): void
}

type LastCall = { undoable: Undoable[]; presses: string[] }

const PAGE_SOURCE = "page"
const NO_APPROVER_NOW = "the app removed its approval function, so the browser's agent can't do this step"
const NEEDS_APPROVER =
  "WebMCP registration needs an approval function: the browser's agent is not one this app wrote, so a person or the app must decide each step it asks for. Set one with setApprover(fn) first."

let engine: Promise<typeof import("./engine")> | null = null
const loadEngine = () => (engine ??= import("./engine"))

function screenNote() {
  const more = [
    ...(hasLive()
      ? [
          "data is what the app's components hold, as shape, and actions are the app's own functions, the most relevant first; moreData and moreActions count the rest. In run, data(words) reads any data whole, actions(words) lists more actions and act(name, ...args) calls one; ×N means N components have it, named like Row, Row#2.",
        ]
      : []),
    ...(hasMap() ? ["see_app: the other screens and how to reach them."] : []),
  ]
  return more.length ? `Only what is on screen now. ${more.join(" ")}` : ""
}

function createBridge(options: BridgeOptions = {}): Bridge {
  const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS
  if (options.appMap !== undefined) setMapSource(options.appMap)
  if (options.live !== undefined) setLiveSource(options.live)
  const listeners = new Set<Listener>()
  const running = new Set<AbortController>()
  let approver: Approve | null = options.approve ?? null
  let unregister: (() => void) | null = null
  let queue: Promise<unknown> = Promise.resolve()
  let calls = 0
  let last: LastCall | null = null

  const emit = (change: AgentChange) => {
    for (const listener of listeners) {
      try {
        listener(change)
      } catch (error) {
        queueMicrotask(() => {
          throw error
        })
      }
    }
  }

  const inTurn = <T>(callOptions: CallOptions | undefined, work: (signal: AbortSignal) => Promise<T>): Promise<T> => {
    const controller = new AbortController()
    const outer = callOptions?.signal
    if (outer?.aborted) controller.abort(outer.reason)
    else outer?.addEventListener("abort", () => controller.abort(outer.reason), { once: true })
    running.add(controller)
    const run = () => work(controller.signal)
    const next = queue.then(run, run).finally(() => running.delete(controller))
    queue = next.catch(() => undefined)
    return next
  }

  const stopped = (signal: AbortSignal) => {
    if (signal.aborted) throw new Error(`The ${STOPPED}.`)
  }

  const refuseWithoutApprover = (callOptions?: CallOptions) =>
    callOptions?.source === WEBMCP_SOURCE && !approver
      ? "The browser's agent can't use this page now: it has no approval function."
      : null

  const turnFor = (tool: string, signal: AbortSignal, callOptions: CallOptions | undefined): Turn => {
    const call = ++calls
    const source = callOptions?.source ?? PAGE_SOURCE
    const record: LastCall = { undoable: [], presses: [] }
    last = record
    return {
      signal,
      undoable: record.undoable,
      allow: (request) =>
        source === WEBMCP_SOURCE && !approver ? Promise.resolve(NO_APPROVER_NOW) : pass({ approve: approver, timeout, tool, source, signal }, request),
      changed: (change) => {
        if (change.do === "press") record.presses.push(change.control)
        emit({ ...change, call, source })
      },
    }
  }

  const bridge: Bridge = {
    get tools() {
      const base = hasMap() ? appTools : tools
      return hasLive() ? base.map((tool) => (tool === run ? liveRun : tool)) : base
    },
    run: (input, callOptions) =>
      inTurn(callOptions, async (signal) => {
        const refused = refuseWithoutApprover(callOptions)
        if (refused) return { ok: false, error: { message: refused }, steps: [], values: {} }
        const { runScript } = await loadEngine()
        return runScript(input, turnFor("run", signal, callOptions))
      }),
    operate: (input, callOptions) =>
      inTurn(callOptions, async (signal) => {
        const refused = refuseWithoutApprover(callOptions)
        if (refused) return { ok: false, error: { step: 0, message: refused }, steps: [], values: {} }
        const { runSteps } = await loadEngine()
        return runSteps(input, turnFor("operate", signal, callOptions))
      }),
    see_screen: (_input, callOptions) =>
      inTurn(callOptions, async (signal) => {
        stopped(signal)
        const refused = refuseWithoutApprover(callOptions)
        if (refused) throw new Error(refused)
        const screen: ScreenResult = await (await loadEngine()).seeScreen()
        const note = screenNote()
        return note ? { ...screen, note } : screen
      }),
    find: (input, callOptions) =>
      inTurn(callOptions, async (signal) => {
        stopped(signal)
        const refused = refuseWithoutApprover(callOptions)
        if (refused) throw new Error(refused)
        return (await loadEngine()).findControls(input)
      }),
    see_app: (input, callOptions) =>
      inTurn(callOptions, async (signal) => {
        stopped(signal)
        const refused = refuseWithoutApprover(callOptions)
        if (refused) throw new Error(refused)
        return (await loadEngine()).seeApp(input)
      }),
    setAppMap(map) {
      setMapSource(map)
    },
    call(name, input, callOptions) {
      switch (name) {
        case "run":
          return bridge.run(input, callOptions)
        case "operate":
          return bridge.operate(input, callOptions)
        case "see_screen":
          return bridge.see_screen(input, callOptions)
        case "find":
          return bridge.find(input, callOptions)
        case "see_app":
          return bridge.see_app(input, callOptions)
        default:
          return Promise.reject(
            new Error(`Unknown tool ${name}. Tools: ${[...bridge.tools.map((tool) => tool.name), "operate"].join(", ")}.`)
          )
      }
    },
    preview: (input) => inTurn(undefined, async () => (await loadEngine()).previewSteps(input)),
    undo: () =>
      inTurn(undefined, async () => {
        const record = last
        last = null
        if (!record) return { ok: true, undone: [], skipped: [] }
        const call = ++calls
        const { undoSteps } = await loadEngine()
        return undoSteps(record.undoable, record.presses, (change) => emit({ ...change, call, source: "undo" }))
      }),
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setApprover(approve) {
      approver = typeof approve === "function" ? approve : null
      if (!options.webmcp) return
      if (approver && !unregister) bridge.registerWebMCP()
      if (!approver && unregister) {
        unregister()
        unregister = null
      }
    },
    registerWebMCP() {
      if (!approver) throw new Error(NEEDS_APPROVER)
      if (!unregister) {
        const remove = registerWebMCP(bridge)
        unregister = () => remove()
      }
      const current = unregister
      return () => {
        if (unregister === current) {
          current()
          unregister = null
        }
      }
    },
    stop() {
      for (const controller of running) controller.abort(new DOMException("Stopped.", "AbortError"))
    },
  }
  if (approver && options.webmcp) bridge.registerWebMCP()
  return bridge
}

export { appTools, createBridge, stepsTools, tools, type Bridge, type BridgeOptions }
