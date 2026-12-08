import type { Approve, LiveAction, Powers, ViewIdentity, ViewPowers } from "@agent-ui/types"
import { useEffect, useReducer, useState } from "react"
import { pushEvent } from "./events"
import { pass, passPower, type PowerName } from "./gate"
import { findAction, hasLive, liveSource, safeResult } from "./live-source"
import { quote } from "./text"

type Context = {
  approver(): Approve | null
  timeout: number
  powers: Powers
}

const SURFACES = '[data-agent-ui="surfaces"]'
const USER_WINDOW_MS = 5000
const STORE_PREFIX = "agent-ui:view:"
const STORE_MAX = 16 * 1024
const USER_EVENTS = ["pointerdown", "click", "keydown", "submit"]

let lastUserAct = -Infinity
let watching = false

function watchUser() {
  if (watching || typeof document === "undefined") return
  watching = true
  for (const type of USER_EVENTS) {
    document.addEventListener(
      type,
      (event) => {
        if (event.isTrusted && event.target instanceof Element && event.target.closest(SURFACES)) lastUserAct = performance.now()
      },
      { capture: true }
    )
  }
}

function byUser() {
  return performance.now() - lastUserAct < USER_WINDOW_MS
}

function argsText(args: unknown[]) {
  let text: string
  try {
    text = JSON.stringify(safeResult(args)) ?? ""
  } catch {
    text = ""
  }
  return text.length > 200 ? `${text.slice(0, 200)}…` : text
}

function storeKey(view: ViewIdentity) {
  return `${STORE_PREFIX}${view.title}`
}

function readStore(view: ViewIdentity): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(storeKey(view))
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === "object" ? parsed : {}
  } catch {
    return {}
  }
}

function writeStore(view: ViewIdentity, key: string, value: unknown) {
  const next = JSON.stringify({ ...readStore(view), [key]: value })
  if (next.length > STORE_MAX) throw new Error(`the view's own storage holds at most ${STORE_MAX / 1024} KB`)
  localStorage.setItem(storeKey(view), next)
}

function createViewPowers(context: Context): ViewPowers {
  const stop = new AbortController()

  const callAction = async (action: LiveAction, args: unknown[], view: string) => {
    const user = byUser()
    if (user ? action.confirm !== undefined : true) {
      const refused = await pass(
        { approve: context.approver(), timeout: context.timeout, tool: "view", source: user ? "view-user" : "view", signal: stop.signal },
        {
          step: 0,
          do: "call",
          target: action.name,
          value: argsText(args),
          control: `action ${action.name}(${action.params}) from ${action.file}, called by the view ${quote(view)}${user ? " after the person clicked it" : ""}`,
          ...(action.confirm !== undefined ? { confirm: action.confirm } : {}),
        }
      )
      if (refused) throw new Error(`${action.name} did not run: ${refused}`)
    }
    return safeResult(await action.call(...args))
  }

  const askedPowers = new Map<string, Promise<string | null>>()
  const power = (view: ViewIdentity, name: PowerName, detail: string) => {
    const key = `${view.id}:${name}`
    const setting = context.powers[name] ?? "ask"
    let asked = askedPowers.get(key)
    if (!asked || setting !== "ask") {
      asked = passPower({ setting, power: name, approve: context.approver(), timeout: context.timeout, signal: stop.signal, title: view.title, detail })
      if (setting === "ask") {
        askedPowers.set(key, asked)
        asked.then((refused) => refused && askedPowers.delete(key))
      }
    }
    return asked.then((refused) => {
      if (refused) throw new Error(`${name} is off for this view: ${refused}`)
    })
  }

  return {
    network: () => context.powers.network ?? "ask",
    appHooks() {
      if (!hasLive()) return {}
      const live = liveSource()
      return Object.fromEntries(
        Object.entries(live.hooks()).map(([name, hook]) => [
          name,
          (...args: unknown[]) =>
            live.guard(hook(...args), (fn, key) => {
              const action: LiveAction = { name: key ? `${name}.${key}` : name, file: "", params: "", from: "hook", consequential: true, call: fn }
              return (...callArgs: unknown[]) => callAction(action, callArgs, name)
            }),
        ])
      )
    },
    capabilities(view) {
      watchUser()
      const live = hasLive() ? liveSource() : null
      return {
        useData(words: unknown) {
          const [, refresh] = useReducer((count: number) => count + 1, 0)
          const text = String(words ?? "")
          useEffect(() => (live ? live.subscribe(text, () => refresh()) : undefined), [text])
          if (!live) return null
          try {
            return live.read(text)
          } catch {
            return null
          }
        },
        act(name: unknown, ...args: unknown[]) {
          return callAction(findAction(name), args, view.title)
        },
        sendEvent(name: unknown, data?: unknown) {
          if (typeof name !== "string" || !name.trim()) throw new Error('sendEvent needs sendEvent(name, data), like sendEvent("submitted", { id })')
          const event = pushEvent({ view: view.id, title: view.title, name: name.trim(), ...(data !== undefined ? { data: hasLive() ? safeResult(data) : data } : {}) })
          return event.id
        },
        async fetch(url: unknown, init?: { method?: string; headers?: Record<string, string>; body?: string }) {
          if (typeof url !== "string") throw new Error("fetch needs a URL string")
          const target = new URL(url, location.href)
          await power(view, "network", `${init?.method ?? "GET"} ${target.href}`)
          const response = await window.fetch(target.href, { method: init?.method, headers: init?.headers, body: init?.body })
          return { ok: response.ok, status: response.status, text: await response.text() }
        },
        appStorage: {
          async get(key: string) {
            await power(view, "storage", `read ${JSON.stringify(key)}`)
            return localStorage.getItem(String(key))
          },
          async set(key: string, value: string) {
            await power(view, "storage", `write ${JSON.stringify(key)}`)
            localStorage.setItem(String(key), String(value))
            return true
          },
        },
        useStoredState(key: unknown, initial?: unknown) {
          const name = String(key)
          const [value, setValue] = useState(() => {
            const stored = readStore(view)
            return name in stored ? stored[name] : initial
          })
          return [
            value,
            (next: unknown) => {
              const resolved = typeof next === "function" ? (next as (old: unknown) => unknown)(value) : next
              writeStore(view, name, resolved)
              setValue(resolved)
            },
          ]
        },
      }
    },
  }
}

export { createViewPowers }
