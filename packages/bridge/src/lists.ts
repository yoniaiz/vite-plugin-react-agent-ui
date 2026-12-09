import { computeAccessibleName } from "dom-accessibility-api"
import { type Control, isShown, placePath, readControls } from "./reader"
import { collapse, quote } from "./text"
import { isHTML } from "./dom"

type Position = { at: number; of: number }

type Counted = { box: Element; kind: string; first: number; last: number; of: number }

const SET_ITEMS = "[aria-posinset][aria-setsize]"
const GRIDS = "[aria-rowcount]"
const INDEXED_ROWS = "[aria-rowindex]"
const NAMED_LISTS = "[role=list], [role=listbox], [role=grid], [role=treegrid], [role=table], [role=feed], [role=tree], table, ul, ol"
const SPACER_SHARE = 0.5
const SPACER_SCREENS = 2
const FACTS_SHOWN = 4

function count(value: string | null) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 ? number : null
}

function itemKind(el: Element) {
  const role = el.getAttribute("role")
  if (role === "option") return "options"
  if (role === "treeitem") return "tree items"
  if (role === "article") return "items"
  return "rows"
}

function gridOf(el: Element) {
  return el.closest(GRIDS)
}

function headerRows(grid: Element) {
  return [...grid.querySelectorAll(INDEXED_ROWS)].filter((row) => gridOf(row) === grid && row.querySelector("[role=columnheader], th")).length
}

function positionOf(row: Element | null): Position | null {
  if (!row) return null
  const item = row.closest(SET_ITEMS)
  if (item) {
    const at = count(item.getAttribute("aria-posinset"))
    const of = count(item.getAttribute("aria-setsize"))
    if (at && of) return { at, of }
  }
  const indexed = row.closest(INDEXED_ROWS)
  const grid = indexed ? gridOf(indexed) : null
  if (!indexed || !grid) return null
  const at = count(indexed.getAttribute("aria-rowindex"))
  const of = count(grid.getAttribute("aria-rowcount"))
  if (!at || !of) return null
  const headers = headerRows(grid)
  return { at: at - headers, of: of - headers }
}

function counted(): Counted[] {
  const found = new Map<Element, Counted>()
  for (const item of document.querySelectorAll(SET_ITEMS)) {
    if (!isShown(item) || item.closest("[data-agent-ui]") || item.getAttribute("role") === "treeitem") continue
    const box = item.parentElement
    const at = count(item.getAttribute("aria-posinset"))
    const of = count(item.getAttribute("aria-setsize"))
    if (!box || !at || !of) continue
    const known = found.get(box)
    if (known) {
      known.first = Math.min(known.first, at)
      known.last = Math.max(known.last, at)
    } else {
      found.set(box, { box, kind: itemKind(item), first: at, last: at, of })
    }
  }
  for (const grid of document.querySelectorAll(GRIDS)) {
    if (!isShown(grid) || grid.closest("[data-agent-ui]")) continue
    const total = count(grid.getAttribute("aria-rowcount"))
    const headers = headerRows(grid)
    const indexes = [...grid.querySelectorAll(INDEXED_ROWS)]
      .filter((row) => gridOf(row) === grid && !row.querySelector("[role=columnheader], th"))
      .map((row) => count(row.getAttribute("aria-rowindex")))
      .filter((index): index is number => index !== null)
    if (!total || !indexes.length) continue
    found.set(grid, { box: grid, kind: "rows", first: Math.min(...indexes) - headers, last: Math.max(...indexes) - headers, of: total - headers })
  }
  return [...found.values()].filter((list) => list.last - list.first + 1 < list.of)
}

function listName(box: Element) {
  const list = box.closest(NAMED_LISTS) ?? box.querySelector(NAMED_LISTS)
  for (const el of [box, list]) {
    const name = el ? collapse(computeAccessibleName(el)) : ""
    if (name) return name
  }
  return ""
}

function boxName(box: Element, controls: Control[] = []) {
  if (box === document.scrollingElement) return "the page"
  const inside = controls.find((control) => box.contains(control.el))
  const name = listName(box) || (inside ? (placePath(inside).at(-1) ?? "") : "")
  return name ? `the list ${quote(name)}` : "the list"
}

function scrolls(el: Element) {
  if (el === document.scrollingElement) return el.scrollHeight > window.innerHeight + 1
  return el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)
}

function spacered(box: Element) {
  if (box === document.scrollingElement || box.scrollHeight < box.clientHeight * SPACER_SCREENS) return false
  let filled = 0
  for (const child of box.querySelectorAll(":scope > *, :scope > * > *")) {
    const style = getComputedStyle(child)
    if (style.position === "absolute" || style.transform !== "none") filled += child.getBoundingClientRect().height
  }
  return filled > 0 && filled < box.scrollHeight * SPACER_SHARE
}

function scrollers(controls: Control[] = readControls().controls): HTMLElement[] {
  const seen = new Set<Element>()
  const found: HTMLElement[] = []
  for (const control of controls) {
    for (let at = control.el.parentElement; at && at !== document.body && at !== document.documentElement; at = at.parentElement) {
      if (seen.has(at)) break
      seen.add(at)
      if (isHTML(at) && !at.closest("[data-agent-ui]") && scrolls(at)) found.push(at)
    }
  }
  const page = document.scrollingElement
  if (page instanceof HTMLElement && scrolls(page)) found.push(page)
  const lists = new Set(counted().map((list) => list.box))
  const rank = (box: Element) => ([...lists].some((list) => box.contains(list)) ? 0 : spacered(box) ? 1 : box === page ? 3 : 2)
  return found.sort((a, b) => rank(a) - rank(b))
}

function number(value: number) {
  return value.toLocaleString("en-US")
}

function listFacts(): string[] {
  const facts = counted().map((list) => {
    const name = listName(list.box)
    return `${list.kind} ${number(list.first)}-${number(list.last)} of ${number(list.of)} are on the page${name ? ` in ${quote(name)}` : ""}; a step that names another reaches it`
  })
  const known = new Set(counted().map((list) => list.box))
  for (const box of scrollers()) {
    if (box === document.scrollingElement || !spacered(box) || [...known].some((list) => box.contains(list))) continue
    const name = listName(box)
    facts.push(`${name ? quote(name) : "a list"} shows only the rows in view; a step that names another row scrolls to it`)
  }
  return facts.slice(0, FACTS_SHOWN)
}

export { boxName, listFacts, number, positionOf, scrollers }
