import type { Control } from "./reader"
import { quote } from "./text"

type Outcome = { ok: true; did: string } | { ok: false; message: string }

type Press = (key: string) => Promise<void>

const PRESSES_MAX = 400
const BIG_FACTOR = 10
const THUMB_LEVELS = 4

function numbersIn(text: string) {
  const plain = text.replace(/(\d),(?=\d{3}\b)/g, "$1")
  return [...plain.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]))
}

function bounds(el: HTMLElement) {
  if (el instanceof HTMLInputElement) {
    const min = el.min === "" ? 0 : Number(el.min)
    const max = el.max === "" ? 100 : Number(el.max)
    return { min, max }
  }
  const number = (name: string, fallback: number) => {
    const value = el.getAttribute(name)
    return value === null || value === "" || Number.isNaN(Number(value)) ? fallback : Number(value)
  }
  return { min: number("aria-valuemin", 0), max: number("aria-valuemax", 100) }
}

function now(el: HTMLElement) {
  const value = el instanceof HTMLInputElement ? el.value : el.getAttribute("aria-valuenow")
  return value === null || value === "" ? null : Number(value)
}

function round(value: number) {
  return Number(value.toFixed(6))
}

function outside(control: Control, want: number) {
  const { min, max } = bounds(control.el)
  return want < min || want > max ? `${quote(control.name)} goes from ${min} to ${max}: ${want} is outside it` : null
}

function readsAs(el: HTMLElement, value: number) {
  const text = el.getAttribute("aria-valuetext")
  return text && text !== String(value) ? `; it reads ${quote(text)}` : ""
}

async function setNative(control: Control, el: HTMLInputElement, want: number, settle: () => Promise<void>): Promise<Outcome> {
  const { min } = bounds(el)
  const step = el.step === "" ? 1 : el.step === "any" ? 0 : Number(el.step)
  if (step > 0) {
    const steps = (want - min) / step
    if (Math.abs(steps - Math.round(steps)) > 1e-6) {
      const lower = round(min + Math.floor(steps) * step)
      return { ok: false, message: `${quote(control.name)} moves in steps of ${step} from ${min}, so ${want} isn't one of its values: the nearest are ${lower} and ${round(lower + step)}` }
    }
  }
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
  el.focus()
  setter?.call(el, String(want))
  el.dispatchEvent(new Event("input", { bubbles: true }))
  el.dispatchEvent(new Event("change", { bubbles: true }))
  await settle()
  const after = now(el)
  if (after !== want) return { ok: false, message: `setting ${quote(control.name)} to ${want} didn't take: it is at ${after ?? "nothing"}` }
  return { ok: true, did: `set to ${want}${readsAs(el, want)}` }
}

async function setByKeys(control: Control, want: number, press: Press, settle: () => Promise<void>): Promise<Outcome> {
  const { el } = control
  el.focus()
  let at = now(el)
  if (at === null) return { ok: false, message: `${quote(control.name)} doesn't say its value (aria-valuenow), so it can't be set` }
  let step: number | null = null
  let big: number | null = null
  let flipped = false
  let stuck: number | null = null
  for (let presses = 0; at !== want && presses < PRESSES_MAX; presses++) {
    const up = want > at
    const gap = Math.abs(want - at)
    const useBig = big !== null ? big > 0 && big <= gap : step !== null && gap >= step * BIG_FACTOR
    const keyUp = flipped ? !up : up
    await press(useBig ? (keyUp ? "PageUp" : "PageDown") : keyUp ? "ArrowRight" : "ArrowLeft")
    const next = now(el)
    if (next === null) break
    const moved = round(next - at)
    if (moved === 0) {
      if (useBig) {
        big = 0
        continue
      }
      stuck = at
      break
    }
    if (moved > 0 !== up && !useBig && step === null) {
      flipped = !flipped
      at = next
      continue
    }
    const crossed = want > at ? next > want : next < want
    if (useBig) {
      big = crossed ? 0 : Math.abs(moved)
      at = next
      continue
    }
    step = Math.abs(moved)
    if (crossed) {
      if (Math.abs(at - want) < Math.abs(next - want)) await press(keyUp ? "ArrowLeft" : "ArrowRight")
      break
    }
    at = next
  }
  await settle()
  const after = now(el)
  if (after === want) return { ok: true, did: `set to ${want}${readsAs(el, want)}` }
  if (stuck !== null) return { ok: false, message: `${quote(control.name)} stopped at ${after}: its keys move it no further toward ${want}` }
  const steps = step ? ` moves in steps of ${round(step)}, so it` : ""
  return { ok: false, message: `${quote(control.name)}${steps} can't be ${want}: it landed on ${after} instead` }
}

async function setSlider(control: Control, text: string, press: Press, settle: () => Promise<void>): Promise<Outcome> {
  const numbers = numbersIn(text)
  if (numbers.length !== 1) return { ok: false, message: `${quote(control.name)} is a slider: give it one number, like "40"; ${quote(text)} has ${numbers.length || "no"} numbers` }
  const [want] = numbers
  const problem = outside(control, want)
  if (problem) return { ok: false, message: problem }
  const { el } = control
  return el instanceof HTMLInputElement && el.type === "range" ? setNative(control, el, want, settle) : setByKeys(control, want, press, settle)
}

function thumbsOf(candidates: Control[], text: string) {
  if (candidates.length < 2 || !candidates.every((control) => control.role === "slider")) return null
  if (numbersIn(text).length !== candidates.length) return null
  let root = candidates[0].el.parentElement
  for (let level = 0; root && level < THUMB_LEVELS && !candidates.every((control) => root!.contains(control.el)); level++) root = root.parentElement
  if (!root || !candidates.every((control) => root!.contains(control.el))) return null
  const sliders = root.querySelectorAll("[role=slider], input[type=range]")
  return sliders.length === candidates.length ? [...candidates].sort((a, b) => (now(a.el) ?? 0) - (now(b.el) ?? 0)) : null
}

async function setThumbs(thumbs: Control[], text: string, press: Press, settle: () => Promise<void>): Promise<Outcome> {
  const wants = numbersIn(text).sort((a, b) => a - b)
  const order = thumbs.map((thumb, index) => ({ thumb, want: wants[index] }))
  for (const { thumb, want } of order) {
    const problem = outside(thumb, want)
    if (problem) return { ok: false, message: problem }
  }
  const rising = wants.reduce((sum, want) => sum + want, 0) > thumbs.reduce((sum, thumb) => sum + (now(thumb.el) ?? 0), 0)
  const did: string[] = []
  for (const { thumb, want } of rising ? [...order].reverse() : order) {
    const outcome = await setSlider(thumb, String(want), press, settle)
    if (!outcome.ok) return did.length ? { ok: false, message: `${did.join(" and ")}, but ${outcome.message}` } : outcome
    did.push(`set ${quote(thumb.name)} to ${want}`)
  }
  return { ok: true, did: (rising ? did.reverse() : did).join(" and ") }
}

function slidersUnder(text: string, sameWords: (a: string, b: string) => boolean): HTMLElement[] | null {
  const SLIDERS = "[role=slider], input[type=range]"
  const labels = [...document.body.querySelectorAll("*")].filter(
    (el) => !el.closest("[data-agent-ui]") && !el.matches(SLIDERS) && el.children.length === 0 && sameWords(el.textContent ?? "", text)
  )
  const found: HTMLElement[][] = []
  for (const label of labels) {
    for (let up = label.parentElement, level = 0; up && up !== document.body && level < THUMB_LEVELS; up = up.parentElement, level++) {
      const sliders = [...up.querySelectorAll<HTMLElement>(SLIDERS)]
      if (!sliders.length) continue
      const roots = new Set(sliders.map((slider) => slider.parentElement?.parentElement))
      if (roots.size === 1) found.push(sliders)
      break
    }
  }
  return found.length === 1 ? found[0] : null
}

export { numbersIn, setSlider, setThumbs, slidersUnder, thumbsOf }
