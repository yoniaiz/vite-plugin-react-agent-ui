import type { FindResult, ScreenResult, SeenControl } from "@agent-ui/types"
import { allOptions, click } from "./driver"
import { listedOptions } from "./options"
import { kindWords, type Control, describe, descriptionOf, nameOf, notesOnScreen, placePath, readControls, stateOf, targetOf, unreachableParts, valueOf } from "./reader"
import { closedPlaces, pagerButton, placeText, pointToFind, REACH, scrollToFind, turnBack } from "./revealer"
import { hasLive, screenLive } from "./live-source"
import { keyFacts } from "./keys"
import { listFacts } from "./lists"
import { hasWords, quote, words } from "./text"

type Seen = { text: string; item: SeenControl }

type Looked = { found: Seen[]; closed: boolean; notes: string[] }

const SCREEN_CAP = 40
const FIND_CAP = 50
const OPTIONS_LISTED = 20
const QUIET_OPENS = 8
const SELECTS = new Set(["combobox", "listbox"])

async function withOptions(controls: Control[]) {
  let opens = 0
  for (const control of controls) {
    if (!SELECTS.has(control.role) || control.secret || control.options) continue
    if (!listedOptions(control.el)?.names.length && opens++ >= QUIET_OPENS) continue
    const options = await allOptions(control)
    if (!options?.names.length) continue
    control.options = options.names.slice(0, OPTIONS_LISTED)
    const more = options.total - control.options.length
    if (more > 0) control.moreOptions = more
  }
}

function seenControl(control: Control, behind?: string): SeenControl {
  const state = stateOf(control)
  const place = placePath(control)
  return {
    target: targetOf(control),
    kind: control.kind,
    name: control.name,
    ...(control.nameFrom ? { nameFrom: control.nameFrom } : {}),
    value: valueOf(control),
    ...(state.length ? { state } : {}),
    ...(control.row && (control.row !== control.name || control.nameFrom === "row") ? { row: control.row } : {}),
    ...(place.length ? { place: place.join(" > ") } : {}),
    ...(behind ? { behind } : {}),
    ...(control.confirm ? { needsPerson: control.confirm } : {}),
    ...(descriptionOf(control) ? { description: descriptionOf(control) } : {}),
    ...(control.options ? { options: control.options } : {}),
    ...(control.moreOptions ? { moreOptions: control.moreOptions } : {}),
  }
}

function onScreen() {
  const { controls, modal } = readControls()
  const popups = controls.filter((control) => control.popup !== null)
  const rest = controls.filter((control) => control.popup === null)
  return { controls, modal, ordered: [...popups, ...rest] }
}

async function screenParts() {
  const { controls, modal, ordered } = onScreen()
  await withOptions(ordered.slice(0, SCREEN_CAP))
  const closed = closedPlaces(controls).map(placeText)
  const next = pagerButton(controls, "next")
  if (next && !next.disabled) closed.push(`more pages of the table, behind ${quote(next.name)}`)
  const lists = listFacts()
  const keys = keyFacts()
  return {
    modal: modal ? nameOf(modal) : null,
    shown: ordered.slice(0, SCREEN_CAP),
    ...(ordered.length > SCREEN_CAP ? { more: ordered.length - SCREEN_CAP } : {}),
    ...(closed.length ? { closed } : {}),
    ...(lists.length ? { lists } : {}),
    ...(keys.length ? { keys } : {}),
  }
}

async function seeScreen(): Promise<ScreenResult> {
  const { modal, shown, ...rest } = await screenParts()
  const lines = shown.map(describe)
  const notes = notesOnScreen()
  const unreachable = unreachableParts()
  return {
    controls: modal !== null ? [`open dialog ${quote(modal)}: only its controls can be used`, ...lines] : lines,
    ...(unreachable.length ? { unreachable } : {}),
    ...(notes.length ? { notes } : {}),
    ...rest,
    ...(hasLive() ? screenLive(shown.map((control) => control.el)) : {}),
  }
}

async function seeScreenItems() {
  const { ordered } = onScreen()
  await withOptions(ordered)
  return ordered.map((control) => seenControl(control))
}

function matches(control: Control, text: string[], kind: string[]) {
  if (kind.length && !hasWords(kindWords(control.kind), kind)) return false
  if (!text.length) return true
  const around = [
    ...words(control.name),
    ...words(control.row),
    ...control.places.flatMap((place) => words(place.name)),
  ]
  return hasWords(around, text)
}

async function lookUp(input: unknown, { all = false } = {}): Promise<Looked | string> {
  const query = (input ?? {}) as { text?: unknown; kind?: unknown; closed?: unknown }
  const text = words(typeof query.text === "string" ? query.text : "")
  const kind = words(typeof query.kind === "string" ? query.kind : "")
  if (!text.length && !kind.length && !all) {
    return `Send "text", "kind" or both, like {"text":"Deploy failures"}.`
  }
  const found = new Map<Element, Seen>()
  const collect = async (where: string | ((control: Control) => string), within?: Element[]) => {
    const fresh = readControls().controls.filter(
      (control) => !found.has(control.el) && (within ? within.some((box) => box.contains(control.el)) && matches(control, [], kind) : matches(control, text, kind))
    )
    await withOptions(fresh)
    for (const control of fresh) {
      const behind = typeof where === "string" ? where : where(control)
      found.set(control.el, {
        text: behind ? `${describe(control)} (behind ${behind})` : describe(control),
        item: seenControl(control, behind || undefined),
      })
    }
    return fresh.length
  }
  await collect("")
  if (query.closed === true) {
    const visited = new Set<string>()
    let tries = 0
    const walk = async (path: string[], within: Set<Element> | null) => {
      for (;;) {
        const controls = readControls().controls
        const next = closedPlaces(controls).find(
          (place) =>
            !visited.has(place.key) && (within ? place.kind !== "tab" && !within.has(place.control.el) : true)
        )
        if (!next || tries >= REACH) return
        visited.add(next.key)
        tries++
        const back =
          next.kind === "tab"
            ? next.control.el.closest("[role=tablist]")?.querySelector<HTMLElement>("[role=tab][aria-selected=true]")
            : null
        const before = new Set(controls.map((control) => control.el))
        await click(next.control.el)
        const here = [...path, placeText(next)]
        await collect(here.join(" > "))
        await walk(here, before)
        if (next.kind === "tab") {
          if (back?.isConnected) await click(back)
        } else if (next.control.el.isConnected && next.control.el.getAttribute("aria-expanded") === "true") {
          await click(next.control.el)
        }
      }
    }
    await walk([], null)
    let turned = 0
    for (; turned < REACH; turned++) {
      const next = pagerButton(readControls().controls, "next")
      if (!next || next.disabled) break
      await click(next.el)
      await collect(`page ${turned + 1} on in the table`)
    }
    await turnBack(turned)
  }
  if (text.length && !found.size) await pointToFind(text, collect, query.closed === true)
  const scrolled = text.length && !found.size ? await scrollToFind(text, collect) : null
  return { found: [...found.values()], closed: query.closed === true, notes: scrolled?.notes ?? [] }
}

function shortcutsNote() {
  const keys = keyFacts()
  return keys.length ? [`The page shows keyboard shortcuts: ${keys.join("; ")}.`] : []
}

function nothingFits(closed: boolean) {
  return `Nothing fits${closed ? ", open or closed" : `; add "closed": true to look in closed tabs, sections and table pages`}.`
}

async function findControls(input: unknown): Promise<FindResult> {
  const looked = await lookUp(input)
  if (typeof looked === "string") return { found: [], message: looked }
  const all = looked.found.map((seen) => seen.text)
  const lists = listFacts()
  const unreachable = unreachableParts()
  return {
    found: all.slice(0, FIND_CAP),
    ...(all.length > FIND_CAP ? { more: all.length - FIND_CAP } : {}),
    ...(lists.length ? { lists } : {}),
    ...(all.length ? {} : { message: [nothingFits(looked.closed), ...looked.notes, ...shortcutsNote()].join(" ") }),
    ...(unreachable.length ? { unreachable } : {}),
  }
}

async function findItems(input: unknown) {
  const looked = await lookUp(input, { all: true })
  if (typeof looked === "string") throw new Error(looked)
  return looked.found.map((seen) => seen.item)
}

export { findControls, findItems, seeScreen, seeScreenItems }
