import type { Action, AgentChange, ApprovalRequest, OperateResult, Step, StepDone, Value } from "@agent-ui/types"
import { choose, chooseOption, fill, fillCell, fillRangeEnd, fillThumbs, toggleNativeOption, isRange, key, keySequence, type Outcome, press, relocate, settle, show, sortTo, toggle } from "./driver"
import { type Found, findIn, opensPicker, parseTarget, takes, type Wanted, withoutKind } from "./finder"
import {
  type Control,
  isAutocomplete,
  isMarkedHidden,
  isShown,
  keyOf,
  label,
  nameOf,
  notesOf,
  openModal,
  placePath,
  readControl,
  readControls,
  sortHeader,
  stateOf,
  targetOf,
  textOutsideControls,
  unreachableParts,
  valueOf,
} from "./reader"
import { STOPPED } from "./gate"
import { appPath, mapHint, placeFor, urlFor } from "./app"
import { drag, plan } from "./drag"
import { keyFacts } from "./keys"
import { actionList, hasLive } from "./live-source"
import { loadMap } from "./map-source"
import { navigate } from "./navigate"
import { holdPending, notePending, type Pending } from "./pending"
import { bareAffirm, cellOf, describePath, fieldUnderHeader, lastEditedRow, look, pagesNote, pageThrough, REACH, reachUnrendered, readCell, regionAround, rememberRow, replay, revealCell, search, startLooking, textUnder } from "./revealer"
import { nativeDate, orderOf, runsOf, sameDates, segmentsOf } from "./dates"
import { FILE_NOTE, watchingFilePickers } from "./files"
import { SIGNATURE_NOTE } from "./signature"
import { slidersUnder, thumbsOf } from "./slider"
import { collapse, hasWords, quote, sameNumber, sameWords, words } from "./text"
import { activeDeep, isHTML, isTag } from "./dom"

type Touched = {
  key: string
  control: Control
  value: Value
  was: Value
  step: number
  at: string
  cell: { column: Element; row: Element } | null
}

type Resolved = { control: Control; via?: string; reads?: { text: string; where: string }; option?: string; cell?: () => Element | null; end?: 0 | 1; thumbs?: Control[] }

type Undoable = {
  step: number
  el: HTMLElement
  do: "fill" | "choose" | "toggle"
  previous: string | boolean
  key: string
  option?: string
}

type Turn = {
  signal: AbortSignal
  allow(request: Omit<ApprovalRequest, "tool" | "source">): Promise<string | null>
  changed(change: Omit<AgentChange, "call" | "source">): void
  undoable: Undoable[]
}

type Session = {
  start: Picture
  seen: Set<Element>
  notes: Set<string>
  done: StepDone[]
  touched: Map<Element, Touched>
  pending: Pending | null
  changedAt: number | null
}

type RowSeen = { text: string; parent: Element | null }

type Picture = {
  rows: Map<Element, RowSeen>
  layers: Map<Element, string>
}

const ACTIONS: readonly Action[] = ["fill", "choose", "toggle", "press", "expect", "go", "drag"]
const SHOWN_VALUE = /[-–—:$€£%\d.,]+/g
const MOVE_ACTIONS = /move|drag|drop|reorder|order|sort|column|status|stage|position/i
const SELECTS = new Set(["combobox", "listbox"])
const ROWS = "li, tr, [role=row], [role=listitem]"
const LAYERS = "[role=dialog], [role=alertdialog], dialog[open], [role=menu], [role=listbox]"
const NEAR_CAP = 14
const NEAR_TEXT_CAP = 200
const GRID_ROW_CELLS = 3
const ROW_TEXT_CAP = 120
const ROWS_LISTED = 5
const ROW_CONTROLS_CAP = 6
const HOLD_MS = 600
const LAYER_BUTTONS = 12
const START_WORDS = new Set(["start", "begin", "beginning"])
const END_WORDS = new Set(["end", "until", "finish"])
const DATE_WORDS = new Set(["date", "dates"])

class StepError extends Error {}

class Refused extends StepError {}

function rawValue(control: Control): string | boolean | null {
  const { el } = control
  if (isTag(el, "input") && (el.type === "checkbox" || el.type === "radio")) return el.checked
  if (isTag(el, "input") || isTag(el, "textarea")) return el.value
  const value = valueOf({ ...control, secret: false })
  return typeof value === "number" ? String(value) : value
}

function gridRows(): Element[] {
  const groups = new Map<string, Element[]>()
  for (const el of document.body.querySelectorAll("*")) {
    if (!(el instanceof HTMLElement) || el.childElementCount < GRID_ROW_CELLS || el.closest(ROWS)) continue
    const cells = [...el.children].map((child) => child.getBoundingClientRect())
    const inLine = cells.every(
      (box, index) => box.height > 0 && Math.abs(box.top - cells[0].top) <= 2 && (index === 0 || box.left > cells[index - 1].left)
    )
    if (!inLine) continue
    const box = el.getBoundingClientRect()
    const key = `${Math.round(box.left)}:${Math.round(box.width)}:${el.childElementCount}`
    groups.set(key, [...(groups.get(key) ?? []), el])
  }
  const found = new Set([...groups.values()].filter((group) => group.length > 1).flat())
  return [...found].filter((el) => {
    for (let up = el.parentElement; up; up = up.parentElement) if (found.has(up)) return false
    return true
  })
}

function picture(): Picture {
  const rows = new Map<Element, RowSeen>()
  for (const row of [...document.querySelectorAll(ROWS), ...gridRows()]) {
    if (row.checkVisibility({ visibilityProperty: true }) && !isMarkedHidden(row)) {
      rows.set(row, { text: collapse(textOutsideControls(row)), parent: row.parentElement })
    }
  }
  const layers = new Map<Element, string>()
  for (const layer of document.querySelectorAll(LAYERS)) {
    if (!isShown(layer)) continue
    if (layer.getAttribute("role") === "listbox" && !layer.querySelector("[role=option]")) continue
    layers.set(layer, layerName(layer))
  }
  return { rows, layers }
}

function layerName(layer: Element) {
  const role = layer.getAttribute("role") ?? "dialog"
  const kind = role === "alertdialog" ? "dialog" : role === "listbox" ? "options" : role
  const name = nameOf(layer)
  const buttons = [...layer.querySelectorAll("button, [role=button], [role=menuitem], [role=option]")]
    .filter(isShown)
    .map((el) => nameOf(el))
    .filter(Boolean)
  const more = buttons.length > LAYER_BUTTONS ? ` and ${buttons.length - LAYER_BUTTONS} more` : ""
  return `${kind}${name ? ` ${quote(name)}` : ""}${buttons.length ? ` with ${buttons.slice(0, LAYER_BUTTONS).join(", ")}${more}` : ""}`
}

function rowText(text: string) {
  return quote(text.length > ROW_TEXT_CAP ? `${text.slice(0, ROW_TEXT_CAP - 1)}…` : text)
}

function counts(picture: Picture) {
  const all = new Map<string, number>()
  for (const { text } of picture.rows.values()) all.set(text, (all.get(text) ?? 0) + 1)
  return all
}

function rowChanges(before: Picture, after: Picture) {
  const left = [...before.rows].filter(
    ([row, seen]) => seen.text && (row.isConnected ? after.rows.has(row) && after.rows.get(row)!.text !== seen.text : true)
  )
  const fresh = [...after.rows].filter(([row, seen]) => seen.text && before.rows.get(row)?.text !== seen.text)
  const used = new Set<Element>()
  const unmatched = fresh.filter(([, seen]) => {
    const match = left.find(([old, was]) => !used.has(old) && was.text === seen.text && (old.isConnected || was.parent === seen.parent))
    if (match) used.add(match[0])
    return !match
  })
  const had = counts(before)
  const has = counts(after)
  const fewer = (text: string) => (has.get(text) ?? 0) < (had.get(text) ?? 0)
  const changes: string[] = []
  const appeared: Element[] = []
  for (const [row, seen] of unmatched) {
    const was = before.rows.get(row)
    if (was && !used.has(row) && left.some(([old]) => old === row) && fewer(was.text)) {
      used.add(row)
      changes.push(`row ${rowText(was.text)} now reads ${rowText(seen.text)}`)
    } else appeared.push(row)
  }
  if (appeared.length) {
    const controls = readControls().controls
    for (const row of appeared.slice(0, ROWS_LISTED)) {
      const inside = controls
        .filter((control) => row.contains(control.el))
        .slice(0, ROW_CONTROLS_CAP)
        .map((control) => `${control.kind} ${quote(targetOf(control))}`)
      changes.push(`row ${rowText(after.rows.get(row)!.text)} appeared${inside.length ? `, with ${inside.join(", ")}` : ""}`)
    }
    if (appeared.length > ROWS_LISTED) changes.push(`and ${appeared.length - ROWS_LISTED} more rows appeared`)
  }
  const became = appeared.map((row) => words(after.rows.get(row)!.text))
  const gone = left.filter(([old, was]) => {
    if (used.has(old) || !fewer(was.text) || became.some((text) => hasWords(text, words(was.text)))) return false
    has.set(was.text, (has.get(was.text) ?? 0) + 1)
    return true
  })
  for (const [, was] of gone.slice(0, ROWS_LISTED)) changes.push(`row ${rowText(was.text)} is gone`)
  if (gone.length > ROWS_LISTED) changes.push(`and ${gone.length - ROWS_LISTED} more rows are gone`)
  return changes
}

function differences(before: Picture, after: Picture) {
  const changes = rowChanges(before, after)
  for (const [layer, name] of after.layers) {
    if (!before.layers.has(layer)) changes.push(`opened ${name}`)
  }
  for (const [layer, name] of before.layers) {
    if (!after.layers.has(layer)) changes.push(`closed ${name.replace(/ with .*/, "")}`)
  }
  return changes
}

function onOff(value: unknown): boolean | null {
  if (typeof value === "boolean") return value
  if (typeof value === "string") {
    const word = value.trim().toLowerCase()
    if (["on", "true", "yes", "checked", "enabled"].includes(word)) return true
    if (["off", "false", "no", "unchecked", "disabled"].includes(word)) return false
  }
  return null
}

function checkStep(raw: unknown): string | null {
  const step = raw as Partial<Step>
  if (!step || typeof step.target !== "string" || !step.target.trim()) {
    return `needs "target", the words that name a control.`
  }
  if (!ACTIONS.includes(step.do as Action)) {
    return `needs "do", one of ${ACTIONS.join(", ")}.`
  }
  if ((step.do === "fill" || step.do === "choose") && (step.value === undefined || step.value === null)) {
    return `(${step.do}) needs "value".`
  }
  if (step.do === "toggle" && onOff(step.value) === null) {
    return `(toggle) needs "value": true or false.`
  }
  if (step.do === "drag" && (typeof step.value !== "string" || !step.value.trim())) {
    return `(drag) needs "value", the words of the list or item to drop it on, like "Done" or "Done > top".`
  }
  if (step.do === "drag" && step.position !== undefined && step.position !== "before" && step.position !== "after") {
    return `(drag) "position" is "before" or "after".`
  }
  if (step.do === "expect" && step.value === undefined) {
    return `(expect) needs "value", what the control should read.`
  }
  return null
}

function checkShape(input: unknown): Step[] | string {
  const example = `{"steps":[{"target":"Project name","do":"fill","value":"Atlas"},{"target":"Save","do":"press"}]}`
  const steps = (input as { steps?: unknown } | null)?.steps
  if (!Array.isArray(steps) || steps.length === 0) {
    return `No step ran: send {"steps":[...]} with at least one step, like ${example}`
  }
  for (const [index, raw] of steps.entries()) {
    const problem = checkStep(raw)
    if (problem) return `No step ran: step ${index + 1} ${problem}`
  }
  return steps as Step[]
}

function notFound(target: string, unreachable: string[]) {
  if (!unreachable.length) return `nothing on the page is called ${quote(target)}.`
  const where = unreachable.length === 1 ? "that frame" : "one of those frames"
  return `the screen shows ${unreachable.join("; ")}. Nothing this page's scripts can reach is called ${quote(target)}; if it is in ${where}, a person has to do this step.`
}

function candidatesText(found: Extract<Found, { kind: "many" }>) {
  const shown = found.candidates.slice(0, 10).map((control) => `${control.kind} ${quote(label(control))}`)
  const more = found.candidates.length - shown.length
  return `${shown.join(", ")}${more > 0 ? ` and ${more} more` : ""}`
}

function sayWhich(candidates: Control[], target: string, action: Action, pool: Control[]) {
  for (const control of candidates.slice(0, 10)) {
    const place = (control.row !== control.name && control.row) || placePath(control).at(-1)
    const options = [
      ...(place ? [{ text: `${place} > ${target}`, lead: "Put the place first" }] : []),
      { text: targetOf(control), lead: "Name it by its target" },
    ]
    for (const option of options) {
      const found = findIn(pool, parseTarget(option.text), action)
      if (found.kind === "one" && found.control.el === control.el) return ` ${option.lead}, like ${quote(option.text)}.`
    }
  }
  return ""
}

async function throughCell(control: Control, step: Step): Promise<Resolved | null> {
  if (step.do === "expect") {
    const reads = readCell(control)
    return reads ? { control, reads } : null
  }
  if (takes(control, step.do)) return null
  return revealCell(control, step)
}

async function resolve(step: Step): Promise<Resolved> {
  startLooking()
  const wanted = parseTarget(step.target)
  const first = await look(wanted, step)
  if (first.found.kind === "one") {
    const { control } = first.found
    if (first.cell) return { control, cell: first.cell }
    if (!first.by) {
      const cell = await throughCell(control, step)
      if (cell) return cell
    }
    const via = first.by ? first.by : first.confirm ? `took ${quote(step.target)} as the dialog's one answer that isn't a way out` : undefined
    return { control, via }
  }
  if (first.found.kind === "many") {
    const thumbs = step.do === "fill" ? thumbsOf(first.found.candidates, String(step.value)) : null
    if (thumbs) return { control: thumbs[0], thumbs }
    const field = fieldUnderHeader(first.found.candidates)
    if (field) return { control: field }
    throw new StepError(
      `${quote(step.target)} fits ${first.found.candidates.length} controls: ${candidatesText(first.found)}.${sayWhich(first.found.candidates, step.target, step.do, readControls().controls)}`
    )
  }
  if (first.note) {
    throw new StepError(`nothing is called ${quote(step.target)}: ${first.note}`)
  }
  if (bareAffirm(wanted, step) && !openModal()) {
    throw new StepError(`no dialog is open to answer with ${quote(step.target)}, and no control is called just ${quote(step.target)}`)
  }
  const radio = step.do === "choose" ? radioIn(wanted, String(step.value)) : null
  if (radio) return radio
  const select = step.do === "toggle" ? optionOwner(wanted) : null
  if (select) return select
  const bare = step.do === "fill" || step.do === "choose" || step.do === "expect" ? withoutKind(wanted) : null
  if (bare) {
    const again = await look(bare, step)
    if (again.found.kind === "one" && !again.by) {
      const cell = await throughCell(again.found.control, step)
      if (cell) return cell
    }
    const field = again.found.kind === "many" ? fieldUnderHeader(again.found.candidates) : null
    if (field) return { control: field }
  }
  const ranged = step.do === "fill" ? rangeEnd(wanted) : null
  if (ranged) return ranged
  const slid = step.do === "fill" ? slidersUnder(step.target, (text, target) => sameWords(text.replace(SHOWN_VALUE, " "), target)) : null
  if (slid) {
    const controls = slid.map((el) => readControl(el))
    const thumbs = thumbsOf(controls, String(step.value))
    if (thumbs) return { control: thumbs[0], thumbs }
    if (controls.length === 1) return { control: controls[0] }
  }
  const modal = openModal()
  if (modal) {
    throw new StepError(
      `nothing called ${quote(step.target)} is in the open ${picture().layers.get(modal) ?? "dialog"}. Finish with the dialog first.`
    )
  }
  const result = await search(wanted, step)
  if (result.kind === "many") {
    const places = result.controls.map((control) => `${control.kind} ${quote(label(control))}`).join(", ")
    throw new StepError(
      `${quote(step.target)} is in more than one place: ${places}.${sayWhich(result.controls, step.target, step.do, result.controls)}`
    )
  }
  if (result.kind === "none") {
    if (result.notes.length) {
      throw new StepError(`nothing is called ${quote(step.target)}: ${result.notes.join("; ")}`)
    }
    const paged = await pageThrough(wanted, step)
    if (paged.kind === "one") {
      const turned = pagesNote(paged.turned)
      return { control: paged.control, via: paged.by ? `${turned}, ${paged.by}` : turned, ...(paged.cell ? { cell: paged.cell } : {}) }
    }
    if (paged.kind === "many") {
      throw new StepError(
        `${quote(step.target)} fits ${paged.candidates.length} controls ${paged.turned} page${paged.turned === 1 ? "" : "s"} on in the table: ${candidatesText({ kind: "many", candidates: paged.candidates })}. Put words from the row first.`
      )
    }
    if (paged.note) throw new StepError(`nothing is called ${quote(step.target)}: ${paged.note}`)
    const reached = paged.turned ? null : await reachUnrendered(wanted, step)
    if (reached?.kind === "one") return { control: reached.control, via: reached.by ? `${reached.via}, ${reached.by}` : reached.via }
    if (reached?.kind === "many") {
      throw new StepError(
        `${quote(step.target)} fits ${reached.candidates.length} controls after it ${reached.via}: ${candidatesText({ kind: "many", candidates: reached.candidates })}. Put words from the row first.`
      )
    }
    const scrolled = reached?.notes.length ? ` ${reached.notes.join(" ")}` : ""
    const holds = result.holds.length ? ` Closed places hold: ${result.holds.join("; ")}.` : ""
    const limit = result.full ? ` Stopped after opening ${REACH} places.` : ""
    const pages = paged.turned ? ` Looked through ${paged.turned} more page${paged.turned === 1 ? "" : "s"} of the table${paged.full ? `, stopping at ${REACH}` : ""}.` : ""
    const keys = keyFacts()
    const shortcuts = keys.length ? ` The page shows keyboard shortcuts: ${keys.join("; ")}.` : ""
    const unreachable = unreachableParts()
    throw new StepError(`${notFound(step.target, unreachable)}${holds}${limit}${pages}${scrolled}${shortcuts}${await mapHint(step.target, unreachable.length > 0)}`)
  }
  if (!(await replay(result.path))) {
    throw new StepError(`${quote(step.target)} was in ${describePath(result.path)}, but it closed again`)
  }
  const again = await look(wanted, step)
  if (again.found.kind !== "one") {
    throw new StepError(`${quote(step.target)} was in ${describePath(result.path)}, but it moved after opening it`)
  }
  const opened = `opened ${describePath(result.path)}`
  return {
    control: again.found.control,
    via: again.by ? `${opened}, ${again.by}` : opened,
  }
}

function rangeEnd(wanted: Wanted): Resolved | null {
  const all = [...wanted.places.flat(), ...wanted.name]
  const ends = all.filter((word) => START_WORDS.has(word) || END_WORDS.has(word))
  if (ends.length !== 1) return null
  const rest = all.filter((word) => word !== ends[0])
  const named = rest.filter((word) => !DATE_WORDS.has(word))
  for (const name of [rest, named]) {
    if (!name.length) continue
    const found = findIn(readControls().controls, { raw: name.join(" "), places: [], name, cased: name.join(" ") }, "fill")
    if (found.kind === "one" && isRange(found.control)) return { control: found.control, end: START_WORDS.has(ends[0]) ? 0 : 1 }
  }
  return null
}

function radioIn(wanted: Wanted, option: string): Resolved | null {
  const radios = readControls().controls.filter((control) => control.role === "radio")
  const groups = new Map<Element, Control[]>()
  for (const radio of radios) {
    const group = [...radio.places].reverse().find((place) => place.kind === "group")
    if (!group || !hasWords(words(group.name), wanted.name)) continue
    if (!wanted.places.every((segment) => hasWords(radio.places.flatMap((place) => words(place.name)), segment))) continue
    groups.set(group.el, [...(groups.get(group.el) ?? []), radio])
  }
  if (groups.size !== 1) return null
  const [group] = groups.values()
  const exact = group.filter((radio) => sameWords(radio.name, option))
  const picked = exact.length ? exact : group.filter((radio) => hasWords(words(radio.name), words(option)))
  if (picked.length === 1) return { control: picked[0] }
  const names = group.map((radio) => quote(radio.name)).join(", ")
  throw new StepError(`the group ${quote(wanted.cased || wanted.raw)} has ${picked.length ? "more than one" : "no"} option ${quote(option)}: its options are ${names}`)
}

function optionOwner(wanted: Wanted): Resolved | null {
  const owner = wanted.places.at(-1)
  if (!owner) return null
  const segments = wanted.raw.split(">").filter((segment) => words(segment).length > 0)
  const found = findIn(readControls().controls, { raw: segments.slice(0, -1).join(">"), places: wanted.places.slice(0, -1), name: owner, cased: "" }, "choose")
  if (found.kind !== "one" || !SELECTS.has(found.control.role)) return null
  return { control: found.control, option: wanted.cased }
}

function quoteKey(control: Control) {
  return `${control.kind} ${quote(label(control))}`
}

function datedControl(control: Control) {
  return control.role === "datefield" || control.role === "timefield" || nativeDate(control.el) || (control.role === "button" && valueOf(control) !== null)
}

function expectStep(control: Control, expected: Value, reads?: Resolved["reads"]): Outcome {
  if (control.secret) {
    return { ok: false, message: `${quote(control.name)} is secret, so it can't be checked` }
  }
  const value = valueOf(control)
  const actual = reads ? reads.text : value === null ? control.row || control.name : value
  const wantOnOff = onOff(expected)
  if (typeof actual === "boolean") {
    return wantOnOff === actual
      ? { ok: true, did: `reads ${show(actual)}, as expected` }
      : { ok: false, message: `${quote(control.name)} is ${show(actual)}, not ${show(expected)}` }
  }
  const text = String(actual)
  const ok =
    collapse(text) === collapse(String(expected)) ||
    (control.role === "spinbutton" && sameNumber(text, String(expected))) ||
    (typeof expected === "string" && hasWords(words(text), words(expected))) ||
    (datedControl(control) && sameDates(text, String(expected), orderOf(runsOf(segmentsOf(control.el))[0] ?? [])))
  const where = reads ? `${reads.where} ` : ""
  return ok
    ? { ok: true, did: `${where}reads ${show(text)}, as expected` }
    : { ok: false, message: `${reads ? reads.where : quote(control.name)} reads ${show(text)}, not ${show(expected)}` }
}

async function perform(step: Step, control: Control, reads?: Resolved["reads"], option?: string, cell?: Resolved["cell"], end?: Resolved["end"], thumbs?: Control[]): Promise<Outcome> {
  if (thumbs) return thumbs.some((thumb) => thumb.disabled) ? { ok: false, message: `${control.kind} ${quote(control.name)} is disabled` } : fillThumbs(thumbs, String(step.value))
  if (control.role === "radio" && step.do === "choose") {
    if (control.disabled) return { ok: false, message: `${control.kind} ${quote(control.name)} is disabled` }
    const outcome = await toggle(control, true)
    return outcome.ok ? { ...outcome, did: outcome.did.startsWith("was") ? `${quote(control.name)} was already chosen` : `chose ${quote(control.name)}` } : outcome
  }
  if (isTag(control.el, "option") && step.do === "toggle") return toggleNativeOption(control, onOff(step.value)!)
  if (end !== undefined) return control.disabled ? { ok: false, message: `${control.kind} ${quote(control.name)} is disabled` } : fillRangeEnd(control, String(step.value), end)
  if (option !== undefined) {
    return control.disabled ? { ok: false, message: `${control.kind} ${quote(control.name)} is disabled` } : chooseOption(control, option, onOff(step.value)!)
  }
  const picker = step.do === "fill" && control.role === "button" && opensPicker(control.el)
  if (step.do !== "expect" && !picker && !takes(control, step.do) && !(step.do === "choose" && control.role.startsWith("menuitem"))) {
    if (!(step.do === "press" && control.role !== "textbox")) {
      return { ok: false, message: `${control.kind} ${quote(control.name)} can't ${step.do}` }
    }
  }
  if (step.do !== "expect" && control.disabled) {
    return { ok: false, message: `${control.kind} ${quote(control.name)} is disabled` }
  }
  if (step.do === "choose" && sortHeader(control)) return sortTo(control, String(step.value))
  if (cell && (step.do === "fill" || step.do === "choose")) return fillCell(control, String(step.value), cell)
  if (step.do === "choose" && control.role.startsWith("menuitem")) {
    const outcome = await press(control)
    return outcome.ok ? { ok: true, did: `pressed ${quote(control.name)} to choose ${quote(String(step.value))}` } : outcome
  }
  switch (step.do) {
    case "fill":
      return fill(control, String(step.value))
    case "choose":
      return choose(control, String(step.value))
    case "toggle":
      return toggle(control, onOff(step.value)!)
    case "press":
      return press(control)
    default:
      return expectStep(control, step.value ?? null, reads)
  }
}

function stillOpen() {
  const open: string[] = []
  for (const name of picture().layers.values()) open.push(name)
  const { controls } = readControls()
  for (const control of controls) {
    if (control.role === "tab" && stateOf(control).includes("selected")) open.push(`tab ${quote(control.name)}`)
    if (control.role === "button" && control.el.getAttribute("aria-expanded") === "true" && !control.el.hasAttribute("aria-haspopup")) {
      open.push(`section ${quote(control.name)}`)
    }
  }
  return open
}

function resendNote(index: number, total: number) {
  const done = index === 0 ? "" : index === 1 ? "Step 1 is done and stays done. " : `Steps 1-${index} are done and stay done. `
  const rest = total - index - 1
  const after = rest === 0 ? "" : rest === 1 ? " with the step after it" : ` with the ${rest} steps after it`
  return `${done}Fix step ${index + 1} and resend it${after}.`
}

function openSession(): Session {
  return {
    start: picture(),
    seen: new Set(readControls().controls.map((control) => control.el)),
    notes: new Set(),
    done: [],
    touched: new Map(),
    pending: null,
    changedAt: null,
  }
}

function nearNow(session: Session, resolved: Control | null) {
  const { controls, modal } = readControls()
  const fresh = controls.filter((control) => !session.seen.has(control.el))
  const active = activeDeep()
  const focused = isHTML(active) && active !== document.body ? active : null
  const anchor = focused ?? lastEditedRow() ?? resolved?.el ?? null
  const region = modal ?? (fresh.length ? null : anchor?.isConnected ? regionAround(anchor) : null)
  const shown = region ? controls.filter((control) => region.contains(control.el)) : fresh
  if (!shown.length) return ""
  for (const note of notesOf(resolved?.el ?? anchor ?? modal)) session.notes.add(note)
  const where = modal ? `in the open ${picture().layers.get(modal) ?? "dialog"}` : region ? "around it" : "appeared in this call"
  const items = shown.slice(0, NEAR_CAP).map((control) => {
    const value = valueOf(control)
    return `${control.kind} ${quote(targetOf(control))}${value === null ? "" : ` = ${show(value)}`}`
  })
  const more = shown.length > NEAR_CAP ? ` and ${shown.length - NEAR_CAP} more` : ""
  const text = region && !modal ? collapse(textOutsideControls(region)).slice(0, NEAR_TEXT_CAP) : ""
  return ` On screen now, ${where}: ${items.join(", ")}${more}${text ? `; its text reads ${quote(text)}` : ""}.`
}

async function goStep(session: Session, step: Step, number: number, turn: Turn): Promise<Value> {
  const map = await loadMap().catch(() => null)
  let place: ReturnType<typeof placeFor>
  try {
    place = placeFor(map, step.target)
  } catch (error) {
    throw new StepError(failure(error))
  }
  const control = `screen ${quote(place.path)}`
  const refused = await turn.allow({ step: number, do: "go", target: step.target, control })
  if (refused) throw new Refused(refused)
  const from = appPath(map)
  const url = urlFor(map, place.path)
  const wanted = appPath(map, url)
  const expected = place.screen
    ? [...place.screen.headings, ...place.screen.controls.flatMap((item) => (item.label ? [item.label] : []))]
    : []
  await navigate(url, expected)
  const now = appPath(map)
  turn.changed({ step: number, do: "go", target: step.target, control, before: from, after: now })
  const named = place.screen?.component ? ` (${place.screen.component})` : ""
  const did =
    now === wanted
      ? `went to ${quote(now)}${named} through the app's router`
      : `went to ${quote(wanted)} through the app's router, and the app sent it on to ${quote(now)}`
  const done = { step: number, target: step.target, did }
  session.done.push(done)
  notePending(session, done)
  refreshTouched(session)
  return now
}

function focusedControl() {
  const el = activeDeep()
  return isHTML(el) && el !== document.body && !el.closest("[data-agent-ui]") ? readControl(el) : null
}

async function keyStep(session: Session, keys: string, number: number, turn: Turn): Promise<Value> {
  const sequence = keySequence(keys)
  if (!sequence) {
    throw new StepError(`${quote(keys)} isn't a key: name keys like "Escape", "Enter", "ArrowDown" or "k", joined by + to hold modifiers ("Meta+K", "Control+Shift+P"), and separated by spaces to press one after another`)
  }
  const focused = focusedControl()
  if (focused?.hidden || isMarkedHidden(activeDeep() ?? document.body)) throw new StepError("what has focus is in a part of the page hidden from agents")
  const on = focused ? ` on ${focused.kind} ${quote(label(focused))}` : ""
  const refused = await turn.allow({
    step: number,
    do: "key",
    target: keys,
    control: `keys ${quote(keys)}${on}`,
    ...(focused?.confirm !== undefined ? { confirm: focused.confirm } : {}),
  })
  if (refused) throw new Refused(refused)
  const before = picture()
  const at = location.href
  const pressed: string[] = []
  for (const [index, { combo, typed }] of sequence.entries()) {
    const now = index ? focusedControl() : null
    if (now && now.el !== focused?.el && (now.confirm !== undefined || now.hidden)) {
      const done = pressed.length ? `after pressing ${pressed.join(" ")}, ` : ""
      throw new StepError(`stopped ${done}before ${combo}: focus is now on ${now.kind} ${quote(label(now))}, which ${now.hidden ? "is hidden from agents" : "needs a person"}; use press on it instead`)
    }
    await key(typed)
    pressed.push(combo)
  }
  const changes = location.href !== at ? [`the page moved to ${quote(location.pathname + location.search + location.hash)}`] : differences(before, picture())
  const done: StepDone = { step: number, target: keys, did: `pressed ${keys}${on}${approvedNote(focused?.confirm)}`, ...(changes.length ? { changes } : {}) }
  session.done.push(done)
  notePending(session, done)
  refreshTouched(session)
  return null
}

function moveActions() {
  if (!hasLive()) return ""
  const lines = actionList("move").filter((line) => MOVE_ACTIONS.test(line.split("(")[0]))
  return lines.length ? ` The app's own actions that may move it, for act(): ${lines.join("; ")}.` : ""
}

async function dragStep(session: Session, step: Step, number: number, turn: Turn): Promise<Value> {
  const planned = plan(step.target, String(step.value), step.position ?? null)
  if (typeof planned === "string") throw new StepError(planned)
  const refused = await turn.allow({
    step: number,
    do: "drag",
    target: step.target,
    value: String(step.value),
    control: planned.control,
    ...(planned.confirm !== undefined ? { confirm: planned.confirm } : {}),
  })
  if (refused) throw new Refused(refused)
  const before = picture()
  const outcome = await drag(planned)
  if (!outcome.ok) throw new StepError(`${outcome.message}${moveActions()}`)
  const changes = differences(before, picture())
  turn.changed({ step: number, do: "drag", target: step.target, control: `item ${quote(planned.item.name)}`, before: outcome.before, after: outcome.after })
  session.changedAt = performance.now()
  const done: StepDone = { step: number, target: step.target, did: `${outcome.did}${approvedNote(planned.confirm)}`, ...(changes.length ? { changes } : {}) }
  session.done.push(done)
  notePending(session, done)
  refreshTouched(session)
  return outcome.after
}

async function doStep(session: Session, step: Step, number: number, turn: Turn): Promise<Value> {
  if (turn.signal.aborted) throw new StepError(STOPPED)
  if (step.do === "go") return goStep(session, step, number, turn)
  if (step.do === "drag") {
    try {
      return await dragStep(session, step, number, turn)
    } catch (caught) {
      if (!(caught instanceof StepError) || caught instanceof Refused || turn.signal.aborted) throw caught
      throw new StepError(`${failure(caught)}.${nearNow(session, null)}`)
    }
  }
  const held: { control: Control | null } = { control: null }
  try {
    return await actStep(session, { ...step, do: step.do as Exclude<Action, "go" | "drag"> }, number, turn, held)
  } catch (caught) {
    if (!(caught instanceof StepError) || caught instanceof Refused || turn.signal.aborted) throw caught
    throw new StepError(`${failure(caught)}.${nearNow(session, held.control)}`)
  }
}

function multiValued(control: Control) {
  const { el } = control
  return isTag(el, "input") && el.value === "" && valueOf(control) !== ""
}

function approvedNote(confirm: string | undefined) {
  return confirm === undefined ? "" : `; it needed a person and was approved: ${quote(confirm)}`
}

function pickerNeedsPerson(control: Control) {
  return new StepError(`${quoteKey(control)} needs a person: ${FILE_NOTE.toLowerCase()} Ask the person to choose the file`)
}

async function actStep(
  session: Session,
  step: Step & { do: Exclude<Action, "go" | "drag"> },
  number: number,
  turn: Turn,
  held: { control: Control | null }
): Promise<Value> {
  let resolved = await resolve(step)
  let { control } = resolved
  held.control = control
  if (control.role === "signature") throw new StepError(`${quoteKey(control)} needs a person: ${SIGNATURE_NOTE} Ask the person to sign it`)
  if (control.role === "file") throw pickerNeedsPerson(control)
  for (const note of notesOf(control.el)) session.notes.add(note)
  const key = keyOf(control)
  if (step.do !== "expect") {
    const refused = await turn.allow({
      step: number,
      do: step.do,
      target: step.target,
      ...(step.value !== undefined ? { value: step.value } : {}),
      control: quoteKey(control),
      ...(control.confirm !== undefined ? { confirm: control.confirm } : {}),
    })
    if (refused) throw new Refused(refused)
    if (!control.el.isConnected) {
      const again = await resolve(step).catch(() => null)
      if (!again || keyOf(again.control) !== key) throw new StepError(`${quote(key)} left the page while waiting for approval`)
      resolved = again
      control = again.control
      held.control = control
    }
  }
  const { via, reads, option, cell: inCell, end, thumbs } = resolved
  const before = picture()
  const at = location.href
  const was = valueOf(control)
  const previous = rawValue(control)
  const cell = step.do === "fill" || step.do === "choose" ? cellOf(control) : null
  const { result: outcome, opened } = await watchingFilePickers(() => perform(step, control, reads, option, inCell, end, thumbs))
  if (opened) throw pickerNeedsPerson(control)
  if (!outcome.ok) throw new StepError(outcome.message)
  if (step.do === "fill" && !control.secret && !isAutocomplete(control.el) && !inCell && control.role !== "slider") {
    const reverted = await revertedOnLeaving(control, String(step.value), was, cell)
    if (reverted !== null) throw new StepError(`filling ${quote(key)} didn't hold: when the field lost focus it went back to ${show(reverted)}`)
  }
  const el = outcome.el ?? control.el
  const now = el.isConnected ? readControl(el) : control
  const value = el.isConnected ? valueOf(now) : was
  const changes =
    location.href !== at ? [`the page moved to ${quote(location.pathname + location.search + location.hash)}`] : differences(before, picture())
  if (step.do !== "press" && step.do !== "expect" && (was !== value || control.secret)) {
    if (was !== value) changes.unshift(`${quote(key)}: ${show(was)} → ${show(value)}`)
    if (option !== undefined) turn.undoable.push({ step: number, el, do: "toggle", previous: !onOff(step.value), key, option })
    else if (step.do === "choose" && multiValued(now)) turn.undoable.push({ step: number, el, do: "choose", previous: false, key, option: String(step.value) })
    else if (previous !== null) turn.undoable.push({ step: number, el, do: step.do, previous, key })
    turn.changed({ step: number, do: step.do, target: step.target, control: key, before: was, after: value })
    if (was !== value) session.changedAt = performance.now()
  } else if (step.do === "press") {
    turn.changed({ step: number, do: "press", target: step.target, control: key, before: null, after: null })
  }
  if (step.do === "press") refreshTouched(session)
  if (value !== null && step.do !== "press") {
    const earlier = session.touched.get(control.el)
    if (el !== control.el) session.touched.delete(control.el)
    const by = step.do === "expect" && earlier ? earlier.step : number
    session.touched.set(el, { key, control: now, value, was: earlier ? earlier.was : was, step: by, at: location.href, cell })
  }
  const done: StepDone = {
    step: number,
    target: step.target,
    did: `${control.kind} ${quote(key)}: ${via ? `${via}, ` : ""}${outcome.did}${step.do === "expect" ? "" : approvedNote(control.confirm)}`,
    ...(changes.length ? { changes } : {}),
  }
  session.done.push(done)
  if (step.do !== "expect") notePending(session, done)
  return step.do === "press" ? null : value
}

async function revertedOnLeaving(control: Control, typed: string, was: Value, cell: Touched["cell"]): Promise<Value> {
  const { el } = control
  if (activeDeep() === el) {
    if (cell) rememberRow(cell.row)
    el.blur()
    await settle()
  }
  const now = el.isConnected && isShown(el) ? valueOf(readControl(el)) : cell ? textUnder(cell.column, cell.row) : null
  if (now === null || String(now) === typed || String(now) !== String(was ?? "")) return null
  if (control.role === "spinbutton" && sameNumber(String(now), typed)) return null
  return now
}

function readTouched(touched: Touched): Value | undefined {
  const { control, cell } = touched
  if (control.el.isConnected && isShown(control.el)) return valueOf(readControl(control.el))
  if (cell) return textUnder(cell.column, cell.row) ?? undefined
  if (location.href !== touched.at) return undefined
  const moved = relocate(control)
  return moved && isShown(moved.el) ? valueOf(moved) : undefined
}

function refreshTouched(session: Session) {
  for (const touched of session.touched.values()) {
    const now = readTouched(touched)
    if (now === undefined) touched.at = ""
    else touched.value = now
  }
}

async function holdValues(session: Session, signal: AbortSignal): Promise<{ step: number; message: string } | null> {
  if (session.changedAt === null || !session.touched.size || signal.aborted) return null
  const left = session.changedAt + HOLD_MS - performance.now()
  if (left > 0) await new Promise((resolve) => setTimeout(resolve, left))
  await settle()
  const lost: { step: number; text: string }[] = []
  for (const touched of session.touched.values()) {
    if (touched.control.secret || !touched.at) continue
    const now = readTouched(touched)
    if (now === undefined || String(now) === String(touched.value) || String(now) !== String(touched.was)) continue
    lost.push({ step: touched.step, text: `${quote(touched.key)} went back to ${show(now)} after step ${touched.step} set it to ${show(touched.value)}` })
  }
  if (!lost.length) return null
  const one = lost.length === 1
  return {
    step: Math.min(...lost.map((item) => item.step)),
    message: `${one ? "A change" : `${lost.length} changes`} didn't hold: ${lost.map((item) => item.text).join("; ")}. The page undid ${one ? "it" : "them"} a moment later, so ${one ? "it isn't" : "they aren't"} done`,
  }
}

function failure(caught: unknown) {
  const message = caught instanceof StepError ? caught.message : String((caught as Error)?.message ?? caught)
  return message.replace(/\.$/, "")
}

function closeSession(session: Session): Omit<OperateResult, "ok" | "error"> {
  const values: Record<string, Value> = {}
  for (const touched of session.touched.values()) {
    values[touched.key] = readTouched(touched) ?? touched.value
  }
  const end = picture()
  const appeared = [...end.layers].filter(([layer]) => !session.start.layers.has(layer)).map(([, name]) => name)
  const open = stillOpen()
  return {
    steps: session.done,
    ...(appeared.length ? { appeared } : {}),
    ...(open.length ? { open } : {}),
    values,
    ...(session.notes.size ? { notes: [...session.notes] } : {}),
  }
}

async function runSteps(input: unknown, turn: Turn): Promise<OperateResult> {
  const steps = checkShape(input)
  if (typeof steps === "string") {
    return { ok: false, error: { step: 0, message: steps }, steps: [], values: {} }
  }
  const session = openSession()
  let error: OperateResult["error"]

  for (const [index, step] of steps.entries()) {
    try {
      if (step.do !== "expect") await holdPending(session, turn.signal, step)
      await doStep(session, step, index + 1, turn)
    } catch (caught) {
      error = {
        step: index + 1,
        message: `Step ${index + 1} (${step.do} ${quote(step.target)}) failed: ${failure(caught)}. ${resendNote(index, steps.length)}`,
      }
      break
    }
  }
  await holdPending(session, turn.signal)
  const lost = await holdValues(session, turn.signal)
  if (lost) error = error ? { ...error, message: `${error.message} ${lost.message}.` } : { step: lost.step, message: `${lost.message}.` }

  const { steps: done, ...rest } = closeSession(session)
  return { ok: !error, ...(error ? { error } : {}), steps: done, ...rest }
}

export {
  keyStep,
  checkShape,
  checkStep,
  closeSession,
  doStep,
  failure,
  holdValues,
  onOff,
  openSession,
  quoteKey,
  refreshTouched,
  resolve,
  runSteps,
  type Session,
  type Turn,
  type Undoable,
}
