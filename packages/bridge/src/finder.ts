import type { Action } from "@agent-ui/types"
import { type Control, isAutocomplete, kindWords, nameWords, readControls, sortHeader } from "./reader"
import { collapse, hasWords, words } from "./text"

type Wanted = {
  raw: string
  places: string[][]
  name: string[]
  cased: string
}

type Found =
  | { kind: "one"; control: Control }
  | { kind: "many"; candidates: Control[] }
  | { kind: "none" }

const TAKES: Record<Action, ReadonlySet<string> | null> = {
  fill: new Set(["textbox", "searchbox", "spinbutton", "combobox", "slider", "gridcell", "datefield", "timefield"]),
  choose: new Set(["combobox", "listbox", "radio", "option", "menuitemradio", "gridcell"]),
  toggle: new Set(["checkbox", "switch", "menuitemcheckbox", "radio", "button"]),
  press: new Set(["button", "link", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "treeitem", "columnheader"]),
  expect: null,
  go: null,
  drag: null,
}

const PICKER_POPUPS = new Set(["dialog", "grid"])

function parseTarget(target: string): Wanted {
  const raw = target.split(">").filter((segment) => words(segment).length > 0)
  const segments = raw.map((segment) => words(segment))
  const name = segments.pop() ?? []
  return { raw: target, places: segments, name, cased: collapse(raw.at(-1) ?? "") }
}

function withoutKind(wanted: Wanted): Wanted | null {
  const last = wanted.name.at(-1)
  if (wanted.name.length < 2 || !last) return null
  if (![...kindWords("field"), ...kindWords("select")].includes(last)) return null
  const raw = wanted.raw.replace(/\s*\S+\s*$/, "")
  return { ...wanted, raw, name: wanted.name.slice(0, -1), cased: wanted.cased.replace(/\s*\S+$/, "") }
}

function opensPicker(el: Element) {
  return PICKER_POPUPS.has(el.getAttribute("aria-haspopup") ?? "")
}

function takes(control: Control, action: Action | undefined) {
  if (!action) return true
  const roles = TAKES[action]
  if (!roles) return true
  if (action === "toggle" && control.role === "button") {
    return control.el.hasAttribute("aria-pressed")
  }
  if (action === "choose" && (control.role === "combobox" || isAutocomplete(control.el) || sortHeader(control))) return true
  return roles.has(control.role)
}

function placeWords(control: Control) {
  return control.places.map((place) => [...words(place.name), ...kindWords(place.kind)])
}

function placesFit(control: Control, places: string[][]) {
  if (places.length === 0) return true
  const own = placeWords(control)
  const row = words(control.row)
  const all = [...own.flat(), ...row]
  return places.every((segment) => hasWords(all, segment))
}

function ownWords(control: Control) {
  const own = [...words(control.name), ...(control.nth ? [String(control.nth)] : [])]
  return control.unnamed ? [...own, ...kindWords(control.kind)] : own
}

function nearWords(control: Control) {
  return [...ownWords(control), ...words(control.row)]
}

function pressable(control: Control, action: Action | undefined) {
  return action === "press" && control.role !== "textbox"
}

function tiers(control: Control, wanted: Wanted, action: Action | undefined) {
  const own = ownWords(control)
  const taking = takes(control, action)
  const ownFits = hasWords(own, wanted.name)
  if (taking && ownFits) return 1
  if (ownFits && pressable(control, action)) return 2
  if (!taking && !wanted.name.some((word) => own.includes(word))) {
    return hasWords(kindWords(control.kind), wanted.name) ? 5 : 0
  }
  const near = nearWords(control)
  if (hasWords(near, wanted.name)) return 3
  const around = [...near, ...placeWords(control).flat(), ...kindWords(control.kind)]
  if (hasWords(around, wanted.name) && wanted.name.some((word) => near.includes(word))) return 4
  if (hasWords(kindWords(control.kind), wanted.name)) return 5
  return 0
}

function exactly(control: Control, wanted: Wanted) {
  return nameWords(control).join(" ") === wanted.name.join(" ")
}

function exactCase(control: Control, wanted: Wanted) {
  const name = control.name || control.row || control.kind
  return collapse(control.nth ? `${name} ${control.nth}` : name) === wanted.cased
}

function narrow(candidates: Control[], action: Action | undefined, wanted: Wanted): Control[] {
  if (candidates.length <= 1) return candidates
  const taking = candidates.filter((control) => takes(control, action))
  let pool = taking.length ? taking : candidates
  const exact = pool.filter((control) => exactly(control, wanted))
  if (exact.length) pool = exact
  if (pool.length === 1) return pool
  const cased = pool.filter((control) => exactCase(control, wanted))
  if (exact.length && cased.length === 1) return cased
  const inPopup = pool.filter((control) => control.popup !== null)
  if (inPopup.length === 1) return inPopup
  return pool
}

function findIn(controls: Control[], wanted: Wanted, action?: Action): Found {
  if (wanted.name.length === 0) return { kind: "none" }
  const byTier: Control[][] = [[], [], [], [], [], []]
  for (const control of controls) {
    if (!placesFit(control, wanted.places)) continue
    const tier = tiers(control, wanted, action)
    if (tier) byTier[tier].push(control)
  }
  for (const tier of [1, 2, 3, 4, 5]) {
    const candidates = narrow(byTier[tier], action, wanted)
    if (candidates.length === 1) return { kind: "one", control: candidates[0] }
    if (candidates.length > 1) return { kind: "many", candidates }
  }
  return { kind: "none" }
}

function find(target: string, action?: Action) {
  const { controls, modal } = readControls()
  return { found: findIn(controls, parseTarget(target), action), modal, controls }
}

function rowsMatching(controls: Control[], segment: string[]) {
  const rows = new Map<Element, Control[]>()
  for (const control of controls) {
    if (!control.rowEl) continue
    if (!hasWords(words(control.row), segment) && !hasWords(words(control.name), segment)) continue
    const list = rows.get(control.rowEl) ?? []
    list.push(control)
    rows.set(control.rowEl, list)
  }
  return rows
}

export { find, findIn, opensPicker, parseTarget, rowsMatching, takes, type Found, type Wanted, withoutKind }
