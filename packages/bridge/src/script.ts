import type { BoxError } from "@agent-ui/box"
import type { Action, LiveAction, RunResult, Step, Value } from "@agent-ui/types"
import { STOPPED } from "./gate"
import { fillParams } from "./app"
import { checkStep, closeSession, doStep, failure, holdValues, keyStep, onOff, openSession, refreshTouched, type Turn } from "./runner"
import { holdPending, notePending } from "./pending"
import { actionList, findAction, hasLive, liveSource, safeResult } from "./live-source"
import { findItems, seeScreenItems } from "./screen"
import { unreachableParts } from "./reader"
import { quote } from "./text"

type Box = Awaited<ReturnType<typeof import("@agent-ui/box").createBox>>

const PAGE_CALLS = 100
const RUN_TIME_MS = 60_000
const RETURN_CAP = 4_000
const VALUES_CAP = 100_000
const CALL_VALUE_SHOWN = 200
const PAGE = "__page"
const ACTING: readonly Action[] = ["fill", "choose", "toggle", "press", "expect", "go"]
const LIVE = ["data", "actions", "act"] as const

const USAGE: Record<Action, string> = {
  fill: 'fill(target, text), like fill("Project name", "Atlas")',
  choose: 'choose(target, option), like choose("Visibility", "Internal")',
  toggle: 'toggle(target, on), with on true or false, like toggle("Email > Weekly digest", false)',
  press: 'press(target), like press("Save")',
  expect: 'expect(target, value), like expect("Project name", "Atlas")',
  go: 'go(screen), with a path or the words of a screen, like go("/settings/team") or go("/projects/:id", { id: "42" })',
  drag: 'drag(item, place, { position }), like drag("Write docs", "Done"), drag("Fix login bug", "Priorities > top") or drag("Milk", "Eggs", { position: "after" })',
}

const SETUP = `{
  const page = globalThis.${PAGE};
  delete globalThis.${PAGE};
  const callerLine = (stack) => {
    const lines = [...String(stack).matchAll(/script\\.js:(\\d+)/g)].map((match) => Number(match[1]));
    return lines[1];
  };
  const failed = (error, stack) => {
    const thrown = new Error(String(error && error.message !== undefined ? error.message : error));
    thrown.line = callerLine(stack);
    return thrown;
  };
  for (const name of ${JSON.stringify([...ACTING, "drag", "key", "see", "find", ...LIVE])}) {
    const call = page[name];
    if (!call) continue;
    globalThis[name] = (...args) => {
      const stack = new Error().stack;
      let pending;
      try {
        pending = call(...args);
      } catch (error) {
        return Promise.reject(failed(error, stack));
      }
      return pending.then(undefined, (error) => {
        throw failed(error, stack);
      });
    };
  }
}`

let loading: Promise<typeof import("@agent-ui/box")> | null = null
const loadBox = () => (loading ??= import("@agent-ui/box"))

function checkInput(input: unknown): string {
  const script = (input as { script?: unknown } | null)?.script
  if (typeof script !== "string" || !script.trim()) {
    throw new Error(
      `Nothing ran: send {"script":"..."}, like {"script":"await fill(\\"Project name\\", \\"Atlas\\")\\nawait press(\\"Save\\")"}`
    )
  }
  return script
}

class TooLarge extends Error {}

function bounded(): (key: string, value: unknown) => unknown {
  let visits = 0
  return (_key, value) => {
    if (++visits > VALUES_CAP) throw new TooLarge(`more than ${VALUES_CAP} values`)
    return value
  }
}

function plainArgs(args: unknown[]): string | null {
  let visits = 0
  const walk = (value: unknown): string | null => {
    if (++visits > VALUES_CAP) return `act arguments are too large: more than ${VALUES_CAP} values`
    if (typeof value === "function") {
      return "act arguments must be plain data: text, numbers, true or false, null, and lists or objects of those"
    }
    if (value && typeof value === "object") {
      for (const item of Object.values(value)) {
        const problem = walk(item)
        if (problem) return problem
      }
    }
    return null
  }
  for (const arg of args) {
    const problem = walk(arg)
    if (problem) return problem
  }
  return null
}

function capped(value: unknown): Pick<RunResult, "value" | "note"> {
  if (value === undefined) return {}
  let json: string | undefined
  try {
    json = JSON.stringify(value, bounded())
  } catch (error) {
    if (error instanceof TooLarge) return { note: `The return value is too large (${error.message}). Return only what is needed.` }
    return { note: `The return value isn't JSON (${failure(error)}). Return plain data.` }
  }
  if (json === undefined) return { note: "The return value isn't JSON. Return plain data." }
  if (json.length <= RETURN_CAP) return { value: JSON.parse(json) }
  return {
    value: json.slice(0, RETURN_CAP),
    note: `The return value was ${json.length} characters of JSON, cut to the first ${RETURN_CAP} as text. Return only what is needed.`,
  }
}

function callRequest(action: LiveAction, step: number, args: unknown[]) {
  let value = ""
  try {
    value = JSON.stringify(safeResult(args)) ?? ""
  } catch {}
  return {
    step,
    do: "call" as const,
    target: action.name,
    value: value.length > CALL_VALUE_SHOWN ? `${value.slice(0, CALL_VALUE_SHOWN)}…` : value,
    ...(value.length > CALL_VALUE_SHOWN ? { fullValue: value } : {}),
    control: `action ${action.name}(${action.params}) from ${action.file}`,
    ...(action.confirm !== undefined ? { confirm: action.confirm } : {}),
  }
}

function lineNote(line: number | undefined) {
  return line === undefined ? "" : `Line ${line}: `
}

function leftNote(done: number) {
  if (done === 0) return ""
  const steps = done === 1 ? "The step before it is done and stays done" : `The ${done} steps before it are done and stay done`
  return ` ${steps}: send a script with only what is left.`
}

async function runScript(input: unknown, turn: Turn): Promise<RunResult> {
  let script: string
  try {
    script = checkInput(input)
  } catch (error) {
    return { ok: false, error: { message: failure(error) + "." }, steps: [], values: {} }
  }
  const session = openSession()
  const unreachable = new Set<string>()
  const reading = <T>(items: T) => {
    for (const part of unreachableParts()) unreachable.add(part)
    return items
  }
  let box: Box | undefined
  let calls = 0
  let tried = 0
  let spent = false
  let ended = false
  let dropQueued = false
  const halt = new AbortController()
  const onStop = () => halt.abort()
  turn.signal.addEventListener("abort", onStop, { once: true })
  const lastFailure: { step?: number; message?: string } = {}
  let queue: Promise<unknown> = Promise.resolve()
  const hold = (next?: Step) => (box ? box.pauseClock(holdPending(session, turn.signal, next)) : holdPending(session, turn.signal, next))

  const pageCall = <T>(work: () => Promise<T>): Promise<T> => {
    if (turn.signal.aborted) return Promise.reject(new Error(STOPPED))
    if (ended) return Promise.reject(new Error("the script had already ended"))
    calls += 1
    if (calls > PAGE_CALLS) {
      spent = true
      halt.abort()
      return Promise.reject(new Error(`stopped: the script made more than ${PAGE_CALLS} page calls`))
    }
    const start = () => (dropQueued ? Promise.reject(new Error("the script was stopped before this call ran")) : work())
    const next = queue.then(start, start)
    queue = next.catch(() => undefined)
    return next
  }

  const acting = (action: Action) =>
    (given: unknown, value?: unknown): Promise<Value> => {
      let target = given
      if (given && typeof given === "object" && typeof (given as { target?: unknown }).target === "string") {
        target = (given as { target: string }).target
      }
      if (action === "go" && typeof target === "string" && value !== undefined) {
        try {
          target = fillParams(target, value)
        } catch (error) {
          return Promise.reject(new Error(failure(error)))
        }
        value = undefined
      }
      if (value !== undefined && value !== null && typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
        return Promise.reject(new Error(`${action} needs ${USAGE[action]}, with plain text, a number or true/false`))
      }
      const step = { target, do: action, ...(value !== undefined ? { value } : {}) } as Step
      if (checkStep(step)) return Promise.reject(new Error(`${action} needs ${USAGE[action]}`))
      if (action === "toggle") step.value = onOff(value)
      return pageCall(async () => {
        if (action !== "expect") await hold(step)
        const number = ++tried
        try {
          return await doStep(session, step, number, {
            ...turn,
            allow: (request) => (box ? box.pauseClock(turn.allow(request)) : turn.allow(request)),
          })
        } catch (error) {
          const message = `${action} ${quote(String(target))} failed: ${failure(error)}`
          Object.assign(lastFailure, { step: number, message })
          throw new Error(message)
        }
      })
    }

  const liveCalls = hasLive()
    ? {
        data: (words: unknown) => {
          if (typeof words !== "string" || !words.trim()) return Promise.reject(new Error('data needs data(words), like data("invoices")'))
          return pageCall(async () => liveSource().read(words))
        },
        actions: (words: unknown) => pageCall(async () => actionList(typeof words === "string" ? words : "")),
        act: (name: unknown, ...args: unknown[]) => {
          const problem = plainArgs(args)
          if (problem) return Promise.reject(new Error(problem))
          return pageCall(async () => {
            const action = findAction(name)
            await hold()
            const number = ++tried
            const refused = await (box ? box.pauseClock(turn.allow(callRequest(action, number, args))) : turn.allow(callRequest(action, number, args)))
            if (refused) {
              const message = `act ${quote(action.name)} failed: ${refused}`
              Object.assign(lastFailure, { step: number, message })
              throw new Error(message)
            }
            const result = safeResult(await action.call(...args))
            const done = { step: number, target: action.name, did: `called ${action.name}` }
            session.done.push(done)
            notePending(session, done)
            refreshTouched(session)
            return result
          })
        },
      }
    : {}

  const capabilities = {
    [PAGE]: {
      ...liveCalls,
      ...Object.fromEntries(ACTING.map((action) => [action, acting(action)])),
      drag: (source: unknown, place: unknown, options?: unknown) => {
        const position = options && typeof options === "object" ? (options as { position?: unknown }).position : undefined
        const step = { target: source, do: "drag", value: place, ...(position !== undefined ? { position } : {}) } as Step
        if (checkStep(step)) return Promise.reject(new Error(`drag needs ${USAGE.drag}`))
        return pageCall(async () => {
          await hold()
          const number = ++tried
          try {
            return await doStep(session, step, number, {
              ...turn,
              allow: (request) => (box ? box.pauseClock(turn.allow(request)) : turn.allow(request)),
            })
          } catch (error) {
            const message = `drag ${quote(String(source))} failed: ${failure(error)}`
            Object.assign(lastFailure, { step: number, message })
            throw new Error(message)
          }
        })
      },
      key: (keys: unknown) => {
        if (typeof keys !== "string" || !keys.trim()) return Promise.reject(new Error('key needs key(keys), like key("Meta+K") or key("Escape")'))
        return pageCall(async () => {
          await hold()
          const number = ++tried
          try {
            return await keyStep(session, keys.trim(), number, {
              ...turn,
              allow: (request) => (box ? box.pauseClock(turn.allow(request)) : turn.allow(request)),
            })
          } catch (error) {
            const message = `key ${quote(keys)} failed: ${failure(error)}`
            Object.assign(lastFailure, { step: number, message })
            throw new Error(message)
          }
        })
      },
      see: () => pageCall(async () => reading(await seeScreenItems())),
      find: (text: unknown, options?: unknown) => {
        const query =
          text && typeof text === "object" ? text : { ...(options && typeof options === "object" ? options : {}), text }
        return pageCall(async () => reading(await findItems(query)))
      },
    },
  }

  const { createBox } = await loadBox()
  box = await createBox({ capabilities, budget: { timeMs: RUN_TIME_MS } })
  try {
    const setup = await box.runScript(SETUP)
    if ("error" in setup) throw new Error(`the script box didn't start: ${setup.error.message}`)
    const outcome = await box.runScript(script, { signal: halt.signal })
    ended = true
    dropQueued = "error" in outcome || spent
    box.dispose()
    await queue
    await holdPending(session, turn.signal)
    const lost = await holdValues(session, turn.signal)
    const closing = { ...closeSession(session), ...(unreachable.size ? { unreachable: [...unreachable] } : {}) }
    if (turn.signal.aborted) {
      return { ok: false, error: { message: `The ${STOPPED}.` }, ...closing }
    }
    if ("error" in outcome || spent) {
      const raw: Partial<BoxError> = "error" in outcome ? outcome.error : {}
      const thrown = (raw.message ?? "").replace(/^Error: /, "")
      const what = spent
        ? `stopped: the script made more than ${PAGE_CALLS} page calls; do the task in fewer`
        : raw.message === "Time limit exceeded"
          ? `stopped: the script ran past its time limit of ${RUN_TIME_MS / 1000} s, not counting waits for a person`
          : raw.message === "Step budget exceeded"
            ? "stopped: the script ran past its step budget, which is sized for short scripts; a loop may never end"
            : thrown
      const step = lastFailure.message === thrown ? lastFailure.step : undefined
      return {
        ok: false,
        error: {
          message: `${lineNote(raw.line)}${what.replace(/\.$/, "")}.${leftNote(session.done.length)}${lost ? ` ${lost.message}.` : ""}`,
          ...(raw.line !== undefined ? { line: raw.line } : {}),
          ...(step !== undefined ? { step } : {}),
        },
        ...closing,
      }
    }
    if (lost) return { ok: false, error: { message: `${lost.message}.`, step: lost.step }, ...capped(outcome.value), ...closing }
    return { ok: true, ...capped(outcome.value), ...closing }
  } finally {
    turn.signal.removeEventListener("abort", onStop)
    box.dispose()
  }
}

export { PAGE_CALLS, RETURN_CAP, RUN_TIME_MS, runScript }
