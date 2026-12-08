import type { AgentEvent, WaitEventResult } from "@agent-ui/types"

const QUEUE_MAX = 100
const DEFAULT_WAIT_S = 30
const MAX_WAIT_S = 300

type Listener = (event: AgentEvent) => void

const queue: AgentEvent[] = []
const listeners = new Set<Listener>()
const waiters = new Set<() => void>()
let next = 1

function pushEvent(event: Omit<AgentEvent, "id" | "at">) {
  const full: AgentEvent = { id: next++, ...event, at: Date.now() }
  queue.push(full)
  if (queue.length > QUEUE_MAX) queue.splice(0, queue.length - QUEUE_MAX)
  for (const listener of [...listeners]) {
    try {
      listener(full)
    } catch (error) {
      queueMicrotask(() => {
        throw error
      })
    }
  }
  for (const wake of [...waiters]) wake()
  return full
}

function onEvent(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function waitSeconds(input: unknown) {
  const given = (input as { timeout?: unknown } | null)?.timeout
  if (given === undefined) return DEFAULT_WAIT_S
  if (typeof given !== "number" || !Number.isFinite(given) || given < 0) {
    throw new Error(`wait_event: timeout is a number of seconds from 0 to ${MAX_WAIT_S}, not ${JSON.stringify(given)}`)
  }
  return Math.min(given, MAX_WAIT_S)
}

async function waitEvent(input: unknown, signal: AbortSignal): Promise<WaitEventResult> {
  const seconds = waitSeconds(input)
  if (queue.length === 0 && seconds > 0) {
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer)
        waiters.delete(done)
        signal.removeEventListener("abort", done)
        resolve()
      }
      const timer = setTimeout(done, seconds * 1000)
      waiters.add(done)
      signal.addEventListener("abort", done, { once: true })
    })
  }
  const events = queue.splice(0, queue.length)
  return events.length ? { events } : { events, note: `No event from a rendered view within ${seconds} s.` }
}

export { onEvent, pushEvent, waitEvent }
