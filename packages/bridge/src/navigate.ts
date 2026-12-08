import { settle } from "./driver"

const ARRIVE_MAX_MS = 10_000
const TRANSLATION_KEY = /^[\w-]+(\.[\w-]+)+$/

function nextEntry(state: unknown): unknown {
  if (!state || typeof state !== "object") return null
  const key = Math.random().toString(36).slice(2, 10)
  const next: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(state)) {
    if (typeof value === "number") next[name] = value + 1
    else if (typeof value === "string" && /key$/i.test(name)) next[name] = key
  }
  return next
}

function bareHash(hash: string) {
  return hash.replace(/\?.*$/, "")
}

function showable(texts: readonly string[]) {
  return texts
    .flatMap((text) => text.split(/\{[^}]*\}/))
    .map((text) => text.replace(/\s+/g, " ").trim())
    .filter((text) => text && !TRANSLATION_KEY.test(text))
}

function showsAny(expected: readonly string[]) {
  const text = document.body.innerText
  return expected.some((item) => text.includes(item))
}

function arrival(ms: number, url: URL, expected: readonly string[]) {
  return new Promise<void>((resolve) => {
    const observer = new MutationObserver(check)
    const cap = setTimeout(done, ms)
    observer.observe(document, { subtree: true, childList: true, characterData: true })
    function check() {
      if (!expected.length || location.pathname !== url.pathname || bareHash(location.hash) !== bareHash(url.hash) || showsAny(expected)) done()
    }
    function done() {
      observer.disconnect()
      clearTimeout(cap)
      resolve()
    }
  })
}

async function navigate(url: URL, expected: readonly string[] = []): Promise<void> {
  if (url.origin !== location.origin) throw new Error(`go only moves inside this app, not to ${url.origin}`)
  if (url.href === location.href) return
  const arrived = arrival(ARRIVE_MAX_MS, url, showable(expected))
  History.prototype.pushState.call(history, nextEntry(history.state), "", url.href)
  dispatchEvent(new PopStateEvent("popstate", { state: history.state }))
  await arrived
  await settle()
}

export { navigate }
