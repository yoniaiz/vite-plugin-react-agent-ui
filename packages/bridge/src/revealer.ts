import type { Action, Value } from "@agent-ui/types"
import { click, hover, key, open, rightClick, settle, whileLoading } from "./driver"
import { hoverOnlyNote } from "./hover"
import { type Found, findIn, rowsMatching, takes, type Wanted } from "./finder"
import { computeAccessibleName } from "dom-accessibility-api"
import { columnBox, columnHeaderAbove, isColumnHeader, semanticHeader, SLACK } from "./naming"
import { boxName, number, positionOf, scrollers } from "./lists"
import { type Control, isShown, nameOf, placePath, readControl, readControls, shortRow, textOutsideControls } from "./reader"
import { collapse, hasWords, quote, sameWords, words } from "./text"
import { isHTML } from "./dom"

type Closed = {
  kind: "section" | "tab" | "branch"
  key: string
  name: string
  control: Control
}

type Asked = { do: Action; value?: Value }

type Look = {
  found: Found
  by?: string
  behind?: string
  confirm?: boolean
  note?: string
  close?: () => Promise<void>
  cell?: () => Element | null
}

type Hit = { path: Closed[]; found: Found }

type Paged =
  | { kind: "one"; control: Control; by?: string; turned: number; cell?: () => Element | null }
  | { kind: "many"; candidates: Control[]; turned: number }
  | { kind: "none"; turned: number; full: boolean; note?: string }

type Band = { top: number; bottom: number }

type Reached =
  | { kind: "one"; control: Control; by?: string; via: string }
  | { kind: "many"; candidates: Control[]; via: string }
  | { kind: "none"; notes: string[] }

type Search =
  | { kind: "hit"; path: Closed[] }
  | { kind: "many"; controls: Control[] }
  | { kind: "none"; holds: string[]; notes: string[]; full: boolean }

const GRIDS = "[role=grid], [role=treegrid], [role=table], table"
const ROWS = "[role=row], tr"
const HEADERS = "[role=columnheader], th"
const CELLS = "[role=gridcell], [role=cell], [role=rowheader], td, th"
const PAGE_OF = /\bpage \d+ of \d+\b/i
const PAGER_LEVELS = 2
const REACH = 24
const CLOSING_MS = 600
const CLOSING_POLL_MS = 50
const HOLDS_SHOWN = 8
const SCROLL_SCREENS = 300
const SCROLL_MS = 20_000
const SCROLLERS = 4
const LOAD_WAIT_MS = 5_000
const LOAD_POLL_MS = 50
const END_WAIT_MS = 600
const LOAD_WORDS = new Set(["load", "show", "see", "view", "fetch", "get", "more", "older", "newer", "earlier", "next", "previous"])
const LOAD_MORE = /^(load|show|see|view|fetch|get)( \d+)? (more|older|newer|earlier|next|previous)\b/

function closedPlaces(controls: Control[]): Closed[] {
  const sections: Closed[] = []
  const tabs: Closed[] = []
  for (const control of controls) {
    if (control.disabled || control.confirm !== undefined) continue
    const path = placePath(control).join(" > ")
    const where = `${path}>${control.name}`
    if (control.role === "tab" && control.el.getAttribute("aria-selected") !== "true") {
      tabs.push({ kind: "tab", key: `tab:${where}`, name: control.name, control })
    } else if (
      control.role === "button" &&
      control.el.getAttribute("aria-expanded") === "false" &&
      !["menu", "true", "listbox", "dialog", "grid", "tree"].includes(control.el.getAttribute("aria-haspopup") ?? "")
    ) {
      sections.push({ kind: "section", key: `section:${where}`, name: control.name, control })
    } else if (control.role === "treeitem" && control.el.getAttribute("aria-expanded") === "false") {
      sections.push({ kind: "branch", key: `branch:${where}`, name: control.name, control })
    }
  }
  return [...sections, ...tabs]
}

function selectedTabIn(control: Control) {
  const list = control.el.closest("[role=tablist]")
  return list?.querySelector<HTMLElement>("[role=tab][aria-selected=true]") ?? null
}

async function openPlace(place: Closed) {
  const back = place.kind === "tab" ? selectedTabIn(place.control) : null
  await click(place.control.el)
  return async () => {
    if (place.kind === "tab") {
      if (back?.isConnected) await click(back)
    } else if (place.control.el.isConnected && place.control.el.getAttribute("aria-expanded") === "true") {
      await click(place.control.el)
    }
  }
}

function menuTriggers(controls: Control[]) {
  return controls.filter((control) => {
    if (control.confirm !== undefined) return false
    const popup = control.el.getAttribute("aria-haspopup")
    return (popup === "menu" || popup === "true") && control.el.getAttribute("aria-expanded") !== "true"
  })
}

const AFFIRM = new Set(["confirm", "ok", "okay", "yes", "continue", "accept", "proceed"])
const DISMISS = new Set(["cancel", "close", "no", "dismiss", "back", "keep"])

function affirmative(controls: Control[], wanted: Wanted, modal: Element | null): Found {
  if (!modal || wanted.name.length !== 1 || !AFFIRM.has(wanted.name[0])) return { kind: "none" }
  const buttons = controls.filter(
    (control) => control.role === "button" && !words(control.name).some((word) => DISMISS.has(word))
  )
  return buttons.length === 1 ? { kind: "one", control: buttons[0] } : { kind: "none" }
}

function bareAffirm(wanted: Wanted, step: Asked) {
  return step.do === "press" && wanted.places.length === 0 && wanted.name.length === 1 && wanted.name[0] === "confirm"
}

function menuItemFor(items: Control[], wanted: Wanted, step: Asked): Found {
  const inside = findIn(items, wanted, step.do)
  if (inside.kind !== "none" || step.do !== "choose" || typeof step.value !== "string") return inside
  const value = words(step.value)
  const fits = items.filter((item) => item.role.startsWith("menuitem") && hasWords(words(item.name), value))
  return fits.length === 1 ? { kind: "one", control: fits[0] } : fits.length ? { kind: "many", candidates: fits } : { kind: "none" }
}

function headerText(header: Element) {
  return collapse(computeAccessibleName(header) || header.textContent || "")
}

function rowsOf(grid: Element) {
  return [...grid.querySelectorAll(ROWS)].filter((row) => row.closest(GRIDS) === grid && !row.querySelector(HEADERS) && isShown(row))
}

function cellAt(wanted: Wanted): Element | null {
  const found: Element[] = []
  for (const grid of document.querySelectorAll(GRIDS)) {
    if (!isShown(grid) || grid.closest("[data-agent-ui]")) continue
    const headers = [...grid.querySelectorAll(HEADERS)].filter((header) => header.closest(GRIDS) === grid && sameWords(headerText(header), wanted.name.join(" ")))
    if (!headers.length) continue
    const rows = rowsOf(grid).filter((row) => {
      const text = words(textOutsideControls(row))
      return wanted.places.every((segment) => hasWords(text, segment))
    })
    for (const row of rows) {
      const cells = [...row.querySelectorAll(CELLS)].filter((cell) => cell.closest(ROWS) === row && sameWords(semanticHeader(cell), wanted.name.join(" ")))
      found.push(...cells)
    }
  }
  return found.length === 1 ? found[0] : null
}

function gridCell(wanted: Wanted, step: Asked): Look | null {
  if (!wanted.places.length || !["fill", "choose", "expect"].includes(step.do)) return null
  const cell = cellAt(wanted)
  if (!(cell instanceof HTMLElement)) return null
  const editing = step.do !== "expect"
  if (editing && cell.getAttribute("role") !== "gridcell") return null
  const control = readControl(cell, cell.getAttribute("role") === "gridcell" ? "gridcell" : "cell")
  const name = semanticHeader(cell)
  const row = control.rowEl ? textOutsideControls(control.rowEl) : ""
  control.name = name
  control.nameFrom = "column header"
  control.row = row
  control.target = row ? `${shortRow(row)} > ${name}` : name
  return { found: { kind: "one", control }, cell: () => cellAt(wanted) }
}

async function look(wanted: Wanted, step: Asked): Promise<Look> {
  const { controls, modal } = readControls()
  const pool = !modal && bareAffirm(wanted, step) ? controls.filter((control) => sameWords(control.name, wanted.name[0])) : controls
  const found = findIn(pool, wanted, step.do)
  if (found.kind !== "none") return { found }
  const confirm = affirmative(controls, wanted, modal)
  if (confirm.kind === "one") return { found: confirm, confirm: true }
  if (wanted.places.length === 0) return { found }
  const cell = gridCell(wanted, step)
  if (cell) return cell
  const notes: string[] = []
  for (const index of [...wanted.places.keys()].reverse()) {
    const segment = wanted.places[index]
    const rest = { ...wanted, places: wanted.places.filter((_, at) => at !== index) }
    const levels = wanted.places.slice(index + 1)
    const rows = rowsMatching(controls, segment)
    const [row] = rows.size === 1 ? rows.values() : []
    const triggers = row ? menuTriggers(row) : []
    if (triggers.length === 1) {
      const through = await throughTrigger(triggers[0], rest, levels, step)
      if (through.found) return through.found
      notes.push(through.note)
    }
    const spot = spotOf(segment, rows)
    if (!spot || gestured.has(spot)) continue
    gestured.add(spot)
    const spotName = spotText(spot)
    await hover(spot)
    const hovered = findIn(readControls().controls, wanted, step.do)
    if (hovered.kind !== "none") return { found: hovered, by: `moved the pointer over ${quote(spotName)}` }
    if (!triggers.length) {
      const shown = menuTriggers([...rowsMatching(readControls().controls, segment).values()].flat())
      if (shown.length === 1) {
        const through = await throughTrigger(shown[0], rest, levels, step, `moved the pointer over ${quote(spotName)}, `)
        if (through.found) return through.found
        notes.push(through.note)
      }
    }
    const before = shownMenus()
    await rightClick(spot)
    const menus = newMenus(before)
    if (menus.length) {
      const items = itemsIn(menus)
      const opened: string[] = []
      const inside = await descend(items, rest, step, levels, opened)
      const close = closer(menus, () => menus.some((menu) => menu.isConnected && isShown(menu)))
      const by = `opened the menu of ${quote(spotName)} with a right click${opened.length ? `, then ${opened.map(quote).join(", then ")}` : ""}`
      if (inside.found.kind !== "none") return { found: inside.found, by, close }
      await close()
      notes.push(inside.note ?? `right-clicking ${quote(spotName)} opened a menu that holds ${listed(inside.items)}`)
    }
    const css = hoverOnlyNote(spot, spotName, wanted.name)
    if (css) notes.unshift(css)
    if (notes.length) return { found, note: notes.join("; ") }
  }
  return notes.length ? { found, note: notes.join("; ") } : { found }
}

const MENUS = "[role=menu], [role=menubar]"
const SPOTS = "li, tr, [role=row], [role=listitem], [role=treeitem], [role=article], article"
const HEADINGS = "h1, h2, h3, h4, h5, h6, [role=heading]"
const SUBMENU_WAIT_MS = 400
const SPOT_NAME_CAP = 60

let gestured = new WeakSet<Element>()

function startLooking() {
  gestured = new WeakSet()
}

function shownMenus() {
  return new Set([...document.querySelectorAll(MENUS)].filter((menu) => isShown(menu) && !menu.closest("[data-agent-ui]")))
}

function newMenus(before: Set<Element>) {
  return [...shownMenus()].filter((menu) => !before.has(menu))
}

function itemsIn(menus: Element[]) {
  return readControls().controls.filter((control) => menus.some((menu) => menu.contains(control.el)))
}

function listed(items: Control[]) {
  return items.map((item) => quote(item.name)).join(", ") || "nothing"
}

function closer(popups: Element[], open: () => boolean) {
  return async () => {
    if (!open()) return
    await key("{Escape}")
    const until = performance.now() + CLOSING_MS
    while (performance.now() < until && popups.some((popup) => popup.isConnected && isShown(popup))) {
      await new Promise((resolve) => setTimeout(resolve, CLOSING_POLL_MS))
    }
  }
}

async function throughTrigger(trigger: Control, wanted: Wanted, levels: string[][], step: Asked, before = ""): Promise<{ found: Look; note?: undefined } | { found?: undefined; note: string }> {
  const where = placePath(trigger).join(" > ")
  const menuName = `the menu ${quote(trigger.name)}${where ? ` in ${where}` : ""}`
  if (!(await open(trigger))) return { note: `${menuName} didn't open` }
  const items = readControls().controls.filter((control) => control.popup !== null)
  const popups = [...new Set(items.map((item) => item.popup))].filter((popup): popup is Element => popup !== null)
  const opened: string[] = []
  const named = levels.length && hasWords(words(trigger.name), levels[0]) ? levels[0] : null
  const inside = named
    ? await descend(items, { ...wanted, places: wanted.places.filter((place) => place !== named) }, step, levels.slice(1), opened)
    : await descend(items, wanted, step, levels, opened)
  const all = [...popups, ...newMenus(new Set(popups))]
  const close = closer(all, () => trigger.el.getAttribute("aria-expanded") === "true" || all.some((popup) => popup.isConnected && isShown(popup)))
  if (inside.found.kind !== "none") {
    const by = `${before}opened the menu ${quote(trigger.name)}${opened.length ? `, then ${opened.map(quote).join(", then ")}` : ""}`
    return { found: { found: inside.found, by, behind: `menu ${quote(trigger.name)}`, close } }
  }
  await close()
  return { note: inside.note ?? `${menuName} holds ${listed(inside.items)}` }
}

async function descend(items: Control[], wanted: Wanted, step: Asked, levels: string[][], opened: string[]): Promise<{ found: Found; items: Control[]; note?: string }> {
  const inside = menuItemFor(items, wanted, step)
  if (inside.kind !== "none" || !levels.length) return { found: inside, items }
  const [level, ...after] = levels
  const subs = items.filter((item) => item.role.startsWith("menuitem") && item.el.hasAttribute("aria-haspopup") && hasWords(words(item.name), level))
  if (subs.length !== 1) return { found: inside, items }
  const [sub] = subs
  const menus = await openSubmenu(sub)
  if (!menus.length) return { found: inside, items, note: `the menu item ${quote(sub.name)} didn't open its menu` }
  opened.push(sub.name)
  const deeper = { ...wanted, places: wanted.places.filter((place) => place !== level) }
  const found = await descend(itemsIn(menus), deeper, step, after, opened)
  return found.found.kind === "none" && !found.note ? { ...found, note: `the menu ${quote(sub.name)} holds ${listed(found.items)}` } : found
}

async function openSubmenu(item: Control) {
  const before = shownMenus()
  const opened = async () => {
    const until = performance.now() + SUBMENU_WAIT_MS
    for (;;) {
      const menus = newMenus(before)
      if (menus.length || performance.now() >= until) return menus
      await new Promise((resolve) => setTimeout(resolve, CLOSING_POLL_MS))
    }
  }
  await hover(item.el)
  let menus = await opened()
  if (menus.length) return menus
  await click(item.el)
  menus = newMenus(before)
  if (menus.length) return menus
  item.el.focus()
  await key("{ArrowRight}")
  return newMenus(before)
}

async function pointToFind(text: string[], collect: (behind: string, within?: Element[]) => Promise<number>, withMenus: boolean): Promise<number> {
  const spot = spotOf(text, rowsMatching(readControls().controls, text))
  if (!spot) return 0
  const name = spotText(spot)
  await hover(spot)
  const shown = await collect(`the pointer over ${quote(name)}`)
  if (shown || !withMenus) return shown
  const before = shownMenus()
  await rightClick(spot)
  const menus = newMenus(before)
  if (!menus.length) return 0
  const held = await collect(`the menu a right click on ${quote(name)} opens`, menus)
  await closer(menus, () => menus.some((menu) => menu.isConnected && isShown(menu)))()
  return held
}

function innermostOf(elements: Element[]) {
  return elements.filter((el) => !elements.some((other) => other !== el && el.contains(other)))
}

function spotOf(segment: string[], rows: Map<Element, Control[]>): HTMLElement | null {
  if (rows.size > 1) return null
  const [row] = rows.keys()
  if (isHTML(row)) return row
  for (const selector of [SPOTS, HEADINGS]) {
    const fits = innermostOf(
      [...document.querySelectorAll(selector)].filter((el) => !el.closest("[data-agent-ui]") && isShown(el) && hasWords(words(textOutsideControls(el)), segment))
    )
    if (fits.length === 1 && fits[0] instanceof HTMLElement) return fits[0]
    if (fits.length > 1) return null
  }
  return null
}

function spotText(spot: Element) {
  const text = collapse(textOutsideControls(spot) || spot.textContent || "")
  return text.length > SPOT_NAME_CAP ? `${text.slice(0, SPOT_NAME_CAP - 1)}…` : text
}

function holdsOf(place: string, before: Set<Element>, wanted: Wanted) {
  const shown = readControls().controls.filter((control) => !before.has(control.el))
  if (shown.length === 0) return `${place}: nothing`
  const groups = new Map<string, string[]>()
  for (const control of shown) {
    const name = control.name || control.row
    const group = `${control.kind}:${words(name).slice(0, 2).join(" ")}`
    groups.set(group, [...(groups.get(group) ?? []), name])
  }
  const parts = [...groups.entries()].slice(0, HOLDS_SHOWN).map(([group, names]) => {
    const kind = group.split(":")[0]
    if (names.length <= 2) return names.map((name) => `${kind} ${quote(name)}`).join(", ")
    return `${names.length} ${kind}s like ${quote(names[0])}`
  })
  const rest = groups.size - Math.min(groups.size, HOLDS_SHOWN)
  const rowHint =
    wanted.places.length === 0 && shown.some((control) => control.rowEl && menuTriggers([control]).length)
      ? "; rows with menus: put the row first, like \"<row text> > <item>\""
      : ""
  return `${place}: ${parts.join(", ")}${rest > 0 ? ` and ${rest} more` : ""}${rowHint}`
}

async function search(wanted: Wanted, step: Asked): Promise<Search> {
  const hits: Hit[] = []
  const holds: string[] = []
  const notes: string[] = []
  const visited = new Set<string>()
  let tries = 0
  let full = false

  async function walk(path: Closed[], within: Set<Element> | null) {
    for (;;) {
      const { controls } = readControls()
      const next = closedPlaces(controls).find(
        (place) =>
          !visited.has(place.key) && (within ? place.kind !== "tab" && !within.has(place.control.el) : true)
      )
      if (!next) return
      if (tries >= REACH) {
        full = true
        return
      }
      visited.add(next.key)
      tries++
      const before = new Set(controls.map((control) => control.el))
      const close = await openPlace(next)
      const here = [...path, next]
      const seen = await look(wanted, step)
      if (seen.found.kind !== "none") {
        hits.push({ path: here, found: seen.found })
        await seen.close?.()
      } else {
        if (seen.note) notes.push(seen.note)
        holds.push(holdsOf(describePath(here), before, wanted))
        await walk(here, before)
      }
      await close()
    }
  }

  await walk([], null)
  if (hits.length === 1 && hits[0].found.kind === "one") {
    return { kind: "hit", path: hits[0].path }
  }
  if (hits.length) {
    const controls = hits.flatMap(({ found }) =>
      found.kind === "many" ? found.candidates : found.kind === "one" ? [found.control] : []
    )
    return { kind: "many", controls }
  }
  return { kind: "none", holds, notes, full }
}

function placeText(place: Closed) {
  return `${place.kind === "branch" ? "tree item" : place.kind} ${quote(place.name)}`
}

function describePath(path: Closed[]) {
  return path.map(placeText).join(" > ")
}

async function replay(path: Closed[]) {
  for (const place of path) {
    const { controls } = readControls()
    const again = closedPlaces(controls).find((candidate) => candidate.key === place.key)
    if (!again) return false
    await click(again.control.el)
  }
  return true
}

const PAGER_PLACE = /pag(e|er|es|ination)\b/i

function pagerButton(controls: Control[], direction: "next" | "previous") {
  const wanted = direction === "next" ? ["next"] : ["previous", "prev"]
  return (
    controls.find((control) => {
      if ((control.role !== "button" && control.role !== "link") || control.confirm !== undefined) return false
      const said = words(control.name)
      if (!said.some((word) => wanted.includes(word))) return false
      return (
        said.includes("page") ||
        control.places.some((place) => place.kind === "navigation" && PAGER_PLACE.test(place.name)) ||
        control.el.closest("[aria-label*=pagination i], [aria-label*=pager i], [class*=pagination i]") !== null ||
        besidePageCount(control.el)
      )
    }) ?? null
  )
}

function besidePageCount(el: Element) {
  let around = el.parentElement
  for (let level = 0; around && around !== document.body && level < PAGER_LEVELS; level++, around = around.parentElement) {
    if (PAGE_OF.test(textOutsideControls(around))) return true
  }
  return false
}

async function turnBack(times: number) {
  for (let left = times; left > 0; left--) {
    const previous = pagerButton(readControls().controls, "previous")
    if (!previous || previous.disabled) return
    await click(previous.el)
  }
}

async function pageThrough(wanted: Wanted, step: Asked, reach = REACH): Promise<Paged> {
  let turned = 0
  while (turned < reach) {
    const next = pagerButton(readControls().controls, "next")
    if (!next || next.disabled) return finish({ kind: "none", turned, full: false })
    await click(next.el)
    turned++
    const seen = await look(wanted, step)
    if (seen.found.kind === "one") return { kind: "one", control: seen.found.control, by: seen.by, turned, ...(seen.cell ? { cell: seen.cell } : {}) }
    if (seen.found.kind === "many") return finish({ kind: "many", candidates: seen.found.candidates, turned })
    if (seen.note) return finish({ kind: "none", turned, full: false, note: seen.note })
  }
  return finish({ kind: "none", turned, full: true })

  async function finish<T extends Paged>(result: T) {
    await turnBack(turned)
    return result
  }
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

function mutations(box: Element) {
  let added = false
  let touched = false
  const observer = new MutationObserver((records) => {
    touched = true
    if (records.some((record) => [...record.addedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE))) added = true
  })
  observer.observe(box === document.scrollingElement ? document.body : box, { subtree: true, childList: true, characterData: true })
  return {
    seen: () => ({ added, touched }),
    stop: () => observer.disconnect(),
  }
}

async function rendered() {
  await frame()
  await frame()
  if (document.querySelector("[aria-busy=true]")) await settle()
}

async function grew(box: Element, height: number, until: number) {
  while (performance.now() < until && box.scrollHeight <= height) await new Promise((resolve) => setTimeout(resolve, LOAD_POLL_MS))
  await settle()
  return box.scrollHeight > height
}

function mayHold(box: Element, wanted: Wanted) {
  if (!wanted.places.length) return true
  const parts: string[] = []
  const walker = document.createTreeWalker(box === document.scrollingElement ? document.body : box, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) parts.push(node.textContent ?? "")
  const text = words(parts.join(" "))
  return wanted.places.every((segment) => hasWords(text, segment))
}

function plural(n: number, word: string) {
  return `${number(n)} ${word}${n === 1 ? "" : "s"}`
}

function scrolledNote(name: string, control: Control | null, screens: number, loads: number) {
  const at = positionOf(control?.rowEl ?? null)
  const how = at ? `to row ${number(at.at)} of ${number(at.of)}` : `${plural(screens, "screen")} down`
  return `scrolled ${name} ${how}${loads ? `, loading more ${plural(loads, "time")}` : ""}`
}

type Where = { name: string; screens: number; loads: number }

type Scrolled<T> = { kind: "hit"; value: T } | { kind: "none"; notes: string[] }

async function scrollIn<T>(box: HTMLElement, wanted: Wanted, seek: (where: Where) => Promise<T | null>, until: number, back = false): Promise<Scrolled<T>> {
  if (box !== document.scrollingElement) box.scrollIntoView({ block: "nearest", inline: "nearest" })
  const start = box.scrollTop
  const name = boxName(box, readControls().controls)
  let screens = 0
  let loads = 0
  let jump = false
  let renders = false
  let end = false
  while (screens < SCROLL_SCREENS && performance.now() < until) {
    const height = box.scrollHeight
    const atEnd = box.scrollTop + box.clientHeight >= height - 1
    const watch = mutations(box)
    if (!atEnd) {
      box.scrollTop = jump ? height : box.scrollTop + box.clientHeight
      screens++
    }
    await rendered()
    const page = box === document.scrollingElement
    const changed = () => {
      const { added, touched } = watch.seen()
      return added || (!page && touched)
    }
    const bottom = () => box.scrollTop + box.clientHeight >= box.scrollHeight - 1
    if (renders && bottom() && !changed()) {
      const patience = performance.now() + END_WAIT_MS
      while (performance.now() < patience && !changed()) await new Promise((resolve) => setTimeout(resolve, LOAD_POLL_MS))
    }
    if (box.scrollHeight <= height && changed() && bottom()) {
      await grew(box, height, Math.min(until, performance.now() + LOAD_WAIT_MS))
    }
    const added = changed()
    watch.stop()
    const longer = box.scrollHeight > height
    if (longer) loads++
    if (added || longer) renders = true
    if (atEnd && !longer && !added) {
      end = true
      break
    }
    if (!added && !longer) {
      jump = true
      continue
    }
    if (!mayHold(box, wanted)) continue
    const value = await seek({ name, screens, loads })
    if (value !== null) {
      if (back) {
        box.scrollTop = start
        await rendered()
      }
      return { kind: "hit", value }
    }
  }
  box.scrollTop = start
  await rendered()
  if (!renders) return { kind: "none", notes: [] }
  const reach = end ? `to its end (${plural(screens, "screen")}${loads ? `, loading more ${plural(loads, "time")}` : ""})` : `${plural(screens, "screen")} down without reaching its end`
  return { kind: "none", notes: [`Scrolled ${name} ${reach}, then back.`] }
}

function seekStep(wanted: Wanted, step: Asked) {
  return async ({ name, screens, loads }: Where): Promise<Reached | null> => {
    const seen = await look(wanted, step)
    if (seen.found.kind === "one") {
      const { control } = seen.found
      control.el.scrollIntoView({ block: "nearest", inline: "nearest" })
      await rendered()
      const again = seen.by ? seen : await look(wanted, step)
      const found = again.found.kind === "one" ? again.found.control : control
      return { kind: "one", control: found, ...(seen.by ? { by: seen.by } : {}), via: scrolledNote(name, found, screens, loads) }
    }
    if (seen.found.kind === "many") {
      return { kind: "many", candidates: seen.found.candidates, via: scrolledNote(name, null, screens, loads) }
    }
    return null
  }
}

async function scrollThrough(boxes: HTMLElement[], wanted: Wanted, step: Asked): Promise<Reached> {
  const until = performance.now() + SCROLL_MS
  const notes: string[] = []
  for (const box of boxes) {
    if (performance.now() >= until) break
    const reached = await scrollIn(box, wanted, seekStep(wanted, step), until)
    if (reached.kind === "hit") return reached.value
    notes.push(...reached.notes)
  }
  return { kind: "none", notes }
}

function listsFor(wanted: Wanted, controls: Control[]) {
  const asked = askedWords(wanted)
  const boxes = scrollers(controls).slice(0, SCROLLERS)
  const near = boxes.filter((box) => box !== document.scrollingElement && controls.some((control) => box.contains(control.el) && placedNear(control, asked)))
  return { boxes, near }
}

async function scrollToFind(text: string[], collect: (behind: (control: Control) => string) => Promise<number>): Promise<{ found: boolean; notes: string[] }> {
  const wanted: Wanted = { raw: text.join(" "), places: [], name: text, cased: "" }
  const { boxes, near } = listsFor(wanted, readControls().controls)
  const until = performance.now() + SCROLL_MS
  const notes: string[] = []
  for (const box of near.length ? near : boxes) {
    if (performance.now() >= until) break
    let hits = 0
    const scrolled = await scrollIn(
      box,
      wanted,
      async ({ name, screens, loads }) => {
        const added = await collect((control) => {
          const at = positionOf(control.rowEl)
          return `${name}, ${at ? `row ${number(at.at)} of ${number(at.of)}` : `${plural(screens, "screen")} down`}${loads ? `, after loading more ${plural(loads, "time")}` : ""}`
        })
        hits += added
        return hits && !added ? true : null
      },
      until,
      true
    )
    if (hits) return { found: true, notes: [] }
    notes.push(...(scrolled.kind === "none" ? scrolled.notes : []))
  }
  return { found: false, notes }
}

function stem(word: string) {
  return word.length > 3 ? word.replace(/s$/, "") : word
}

function askedWords(wanted: Wanted) {
  return new Set([...wanted.places.flat(), ...wanted.name].map(stem))
}

function placedNear(control: Control, asked: Set<string>) {
  return placePath(control).some((text) => words(text).some((word) => !LOAD_WORDS.has(word) && asked.has(stem(word))))
}

function moreButtons(controls: Control[], wanted: Wanted) {
  const buttons = controls.filter(
    (control) =>
      (control.role === "button" || control.role === "link") &&
      control.confirm === undefined &&
      !control.el.hasAttribute("aria-haspopup") &&
      !control.el.hasAttribute("aria-expanded") &&
      LOAD_MORE.test(words(control.name).join(" "))
  )
  const asked = askedWords(wanted)
  const near = buttons.filter((control) => placedNear(control, asked) || words(control.name).some((word) => !LOAD_WORDS.has(word) && asked.has(stem(word))))
  return { near, unscoped: buttons.filter((control) => placePath(control).length === 0) }
}

async function loadMore(wanted: Wanted, step: Asked, nearOnly: boolean): Promise<Reached> {
  let pressed = 0
  let last = ""
  while (pressed < REACH) {
    const buttons = moreButtons(readControls().controls, wanted)
    const more = (buttons.near.length || nearOnly ? buttons.near : buttons.unscoped).find((control) => !control.disabled)
    if (!more) break
    last = more.name
    const name = nameOf(more.el)
    await click(more.el)
    await whileLoading(more.el, name)
    pressed++
    const seen = await look(wanted, step)
    const via = `pressed ${quote(last)} ${plural(pressed, "time")}`
    if (seen.found.kind === "one") return { kind: "one", control: seen.found.control, ...(seen.by ? { by: seen.by } : {}), via }
    if (seen.found.kind === "many") return { kind: "many", candidates: seen.found.candidates, via }
  }
  if (!pressed) return { kind: "none", notes: [] }
  return { kind: "none", notes: [`Pressed ${quote(last)} ${plural(pressed, "time")}${pressed >= REACH ? `, stopping at ${REACH}` : ", until there was no more"}.`] }
}

async function reachUnrendered(wanted: Wanted, step: Asked): Promise<Reached> {
  const { controls } = readControls()
  const { boxes, near } = listsFor(wanted, controls)
  const buttons = moreButtons(controls, wanted).near
  const focused = near.length > 0 || buttons.length > 0
  const scrolled = await scrollThrough(focused ? near : boxes, wanted, step)
  if (scrolled.kind !== "none") return scrolled
  const loaded = focused && !buttons.length ? { kind: "none" as const, notes: [] } : await loadMore(wanted, step, focused)
  if (loaded.kind !== "none") return loaded
  return { kind: "none", notes: [...scrolled.notes, ...loaded.notes] }
}

function pagesNote(turned: number) {
  return `turned ${turned} page${turned === 1 ? "" : "s"} on in the table`
}

let lastRow: WeakRef<Element> | null = null

function rowElementOf(el: Element) {
  const semantic = el.closest("tr, [role=row]")
  if (semantic) return semantic
  const height = el.getBoundingClientRect().height
  let row = el
  while (row.parentElement && row.parentElement !== document.body) {
    if (row.parentElement.getBoundingClientRect().height > height * 1.5 + SLACK) break
    row = row.parentElement
  }
  return row
}

function bandOf(row: Element): Band {
  const rect = row.getBoundingClientRect()
  return { top: rect.top, bottom: rect.bottom }
}

function under(control: Control, column: DOMRect, band: Band) {
  const rect = control.el.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const height = band.bottom - band.top
  return x >= column.left - SLACK && x <= column.right + SLACK && y >= band.top - height && y <= band.bottom + height
}

async function revealCell(header: Control, step: Asked): Promise<{ control: Control; via: string } | null> {
  if (step.do !== "fill" && step.do !== "choose") return null
  const column = header.el.closest<HTMLElement>("th, [role=columnheader]") ?? header.el
  if (!isColumnHeader(column)) return null
  const below = (el: Element) => el.getBoundingClientRect().top >= column.getBoundingClientRect().bottom - SLACK
  const editable = readControls().controls.filter((control) => control.el !== header.el && takes(control, step.do) && below(control.el))
  const active = editable.find((control) => control.el === document.activeElement || control.el.contains(document.activeElement))
  const top = editable.length
    ? editable.reduce((first, control) => (control.el.getBoundingClientRect().top < first.el.getBoundingClientRect().top ? control : first))
    : null
  const remembered = lastRow?.deref()
  const row = (active ?? top) ? rowElementOf((active ?? top)!.el) : remembered?.isConnected && below(remembered) ? remembered : null
  if (!row) return null
  row.scrollIntoView({ block: "nearest", inline: "nearest" })
  const band = bandOf(row)
  const box = columnBox(column)
  const already = editable.find((control) => under(control, box, band))
  if (already) return { control: already, via: `took the field under the column ${quote(header.name)}` }
  const cell = document.elementFromPoint(box.left + box.width / 2, (band.top + band.bottom) / 2)
  if (!(cell instanceof HTMLElement) || column.contains(cell) || cell.closest("[data-agent-ui]")) return null
  lastRow = new WeakRef(row)
  await click(cell)
  const shown = readControls().controls.filter((control) => takes(control, step.do) && under(control, box, band))
  const opened = shown.find((control) => control.el === document.activeElement) ?? (shown.length === 1 ? shown[0] : null)
  return opened ? { control: opened, via: `pressed the cell under the column ${quote(header.name)} to edit it` } : null
}

function columnOf(header: Control) {
  const column = header.el.closest<HTMLElement>("th, [role=columnheader]") ?? header.el
  return isColumnHeader(column) ? column : null
}

function textUnder(column: Element, row: Element) {
  if (!column.isConnected || !row.isConnected) return null
  if (row.getBoundingClientRect().top < column.getBoundingClientRect().bottom - SLACK) return null
  row.scrollIntoView({ block: "nearest", inline: "nearest" })
  const box = columnBox(column)
  const band = bandOf(row)
  const cell = document.elementFromPoint(box.left + box.width / 2, (band.top + band.bottom) / 2)
  if (!(cell instanceof HTMLElement) || column.contains(cell) || !row.contains(cell)) return null
  return collapse(cell instanceof HTMLInputElement || cell instanceof HTMLTextAreaElement ? cell.value : (cell.textContent ?? ""))
}

function regionAround(el: Element) {
  const row = rowElementOf(el)
  const height = row.getBoundingClientRect().height
  let region = row
  while (region.parentElement && region.parentElement !== document.body) {
    if (region.parentElement.getBoundingClientRect().height > height * 3 + SLACK) break
    region = region.parentElement
  }
  return region
}

function rememberRow(row: Element) {
  lastRow = new WeakRef(row)
}

function lastEditedRow() {
  const row = lastRow?.deref()
  return row?.isConnected ? row : null
}

function readCell(header: Control): { text: string; where: string } | null {
  const column = columnOf(header)
  const row = lastRow?.deref()
  if (!column || !row) return null
  const text = textUnder(column, row)
  return text === null ? null : { text, where: `the cell under the column ${quote(header.name)}` }
}

function cellOf(control: Control): { column: Element; row: Element } | null {
  if (control.nameFrom !== "column header") return null
  const above = columnHeaderAbove(control.el)
  return above ? { column: above.item, row: rowElementOf(control.el) } : null
}

function fieldUnderHeader(candidates: Control[]) {
  const headers = candidates.filter((control) => control.role === "button" && columnOf(control))
  const rest = candidates.filter((control) => !headers.includes(control))
  if (!headers.length || rest.length !== 1) return null
  const rect = rest[0].el.getBoundingClientRect()
  const center = rect.left + rect.width / 2
  return headers.every((header) => {
    const box = columnBox(columnOf(header)!)
    return center >= box.left - SLACK && center <= box.right + SLACK && rect.top >= box.bottom - SLACK
  })
    ? rest[0]
    : null
}

export {
  pointToFind,
  scrollToFind,
  startLooking,
  type Asked,
  bareAffirm,
  cellOf,
  fieldUnderHeader,
  lastEditedRow,
  rememberRow,
  readCell,
  regionAround,
  textUnder,
  type Closed,
  closedPlaces,
  describePath,
  look,
  openPlace,
  pagerButton,
  pagesNote,
  pageThrough,
  placeText,
  REACH,
  reachUnrendered,
  replay,
  revealCell,
  search,
  turnBack,
}
