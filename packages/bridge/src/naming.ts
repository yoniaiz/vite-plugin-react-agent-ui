import { computeAccessibleName } from "dom-accessibility-api"
import { hasLive, liveSource } from "./live-source"
import { collapse } from "./text"
import { isTag } from "./dom"

type Inferred = { name: string; from: "column header" | "placeholder" | "preceding text" | "component props" | "pager" }

const CELLS = "td, th, [role=gridcell], [role=cell]"
const ARIA_CELLS = "[role=gridcell], [role=cell], [role=columnheader], [role=rowheader]"
const HEADER_LIKE = "th, [role=columnheader], button, [role=button]"
const GROUPS =
  "tr, [role=row], li, [role=listitem], fieldset, [role=group], [role=radiogroup], form, [role=dialog], [role=alertdialog], dialog, [role=tabpanel], [role=region], [role=toolbar]"
const TEXT_ENTRY =
  "input, textarea, select, [contenteditable=true], [contenteditable=''], [role=textbox], [role=searchbox], [role=spinbutton]"
const FIELDS =
  "input:not([type=hidden]), textarea, select, [contenteditable=true], [contenteditable=''], [role=textbox], [role=searchbox], [role=spinbutton], [role=combobox], [role=listbox], [role=checkbox], [role=switch], [role=radio], [role=slider]"
const NAMING_PROPS = ["label", "placeholder", "name", "field", "source", "title"]
const UNSEEN = "[aria-hidden=true], [data-agent-hidden], [data-agent-secret]"
const LEVELS = 6
const SLACK = 4
const COLUMN_SLACK = 16
const ABOVE_MIN = 48
const STRIP_MIN = 3
const TEXT_MAX = 60
const PAGER_ITEM = "button, [role=button], a[href]"
const PAGE_NUMBER = /^\d+$/
const PAGER_START = [["previous page"], ["first page", "previous page"]]
const PAGER_END = [["next page"], ["next page", "last page"]]

function textOf(el: Element) {
  return collapse(computeAccessibleName(el) || el.textContent || "")
}

function shown(el: Element) {
  return !el.closest(UNSEEN) && el.checkVisibility({ visibilityProperty: true })
}

function tableColumn(cell: HTMLTableCellElement) {
  let column = 0
  for (const before of (cell.parentElement as HTMLTableRowElement).cells) {
    if (before === cell) break
    column += before.colSpan
  }
  return column
}

function tableHeader(cell: HTMLTableCellElement) {
  const table = cell.closest("table")
  const row = cell.parentElement
  if (!table || !isTag(row, "tr")) return ""
  const head =
    (table.tHead && table.tHead.rows[table.tHead.rows.length - 1]) ??
    [...table.rows].find((candidate) => candidate !== row && [...candidate.cells].every((item) => item.tagName === "TH"))
  if (!head || head === row) return ""
  const column = tableColumn(cell)
  let at = 0
  for (const header of head.cells) {
    if (column >= at && column < at + header.colSpan) return header === cell ? "" : textOf(header)
    at += header.colSpan
  }
  return ""
}

function ariaIndex(cell: Element) {
  const given = Number(cell.getAttribute("aria-colindex"))
  if (given) return { given: true, index: given }
  const row = cell.closest("[role=row]")
  const cells = row ? [...row.querySelectorAll(ARIA_CELLS)].filter((item) => item.closest("[role=row]") === row) : []
  return { given: false, index: cells.indexOf(cell) }
}

function ariaHeader(cell: Element) {
  const row = cell.closest("[role=row]")
  const grid = row?.closest("[role=grid], [role=table], [role=treegrid]")
  if (!row || !grid) return ""
  const { given, index } = ariaIndex(cell)
  if (index < 0) return ""
  const headers = [...grid.querySelectorAll("[role=columnheader]")].filter((header) => !row.contains(header))
  const header = given
    ? headers.find((item) => Number(item.getAttribute("aria-colindex")) === index)
    : headers.filter((item) => item.closest("[role=row]") === headers[0]?.closest("[role=row]"))[index]
  return header ? textOf(header) : ""
}

function semanticHeader(el: Element) {
  const cell = el.closest(CELLS)
  if (!cell || cell.matches("th, [role=columnheader]")) return ""
  return (isTag(cell, "td") || isTag(cell, "th")) ? tableHeader(cell) : ariaHeader(cell)
}

function headerBoxes(except?: Element) {
  return [...document.querySelectorAll(HEADER_LIKE)]
    .filter((item) => item !== except && shown(item))
    .map((item) => ({ item, rect: item.getBoundingClientRect() }))
}

function columnBox(el: Element) {
  const height = el.getBoundingClientRect().height
  let cell = el
  for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    if (parent.getBoundingClientRect().height > height * 1.5 + SLACK) break
    if ([...parent.querySelectorAll(HEADER_LIKE)].some((other) => other !== el && !el.contains(other) && !other.contains(el))) break
    cell = parent
  }
  return cell.getBoundingClientRect()
}

function inStrip(rect: DOMRect, boxes: { rect: DOMRect }[]) {
  const strip = boxes.filter(
    (other) =>
      other.rect !== rect &&
      Math.abs(other.rect.top - rect.top) <= SLACK &&
      (other.rect.right <= rect.left + SLACK || other.rect.left >= rect.right - SLACK)
  )
  return strip.length + 1 >= STRIP_MIN
}

function isColumnHeader(el: Element) {
  if (el.closest("th, [role=columnheader]")) return true
  const rect = el.getBoundingClientRect()
  return rect.width > 1 && inStrip(rect, headerBoxes(el))
}

function columnHeaderAbove(el: Element) {
  const box = el.getBoundingClientRect()
  if (box.width <= 1 || box.height <= 1) return null
  const center = box.left + box.width / 2
  const reach = Math.max(ABOVE_MIN, box.height * 2)
  const boxes = headerBoxes().filter(({ item }) => !item.contains(el) && !el.contains(item))
  let best: { item: Element; rect: DOMRect } | null = null
  for (const candidate of boxes) {
    const { rect } = candidate
    if (rect.bottom > box.top + SLACK || box.top - rect.bottom > reach) continue
    if (best && best.rect.bottom >= rect.bottom) continue
    const column = columnBox(candidate.item)
    if (center < column.left - SLACK || center > column.right + SLACK) continue
    if (box.left < column.left - COLUMN_SLACK || box.right > column.right + COLUMN_SLACK) continue
    if (inStrip(rect, boxes)) best = candidate
  }
  return best
}

function columnHeader(el: Element) {
  const semantic = semanticHeader(el)
  if (semantic) return semantic
  const above = columnHeaderAbove(el)
  return above ? textOf(above.item) : ""
}

function near(text: Range, box: DOMRect) {
  const rect = text.getBoundingClientRect()
  if (!rect.width || !rect.height) return false
  const sameLine = rect.top < box.bottom && rect.bottom > box.top && rect.right <= box.left + SLACK
  const above =
    rect.bottom <= box.top + SLACK &&
    box.top - rect.bottom <= ABOVE_MIN &&
    rect.left < box.right &&
    rect.right > box.left - COLUMN_SLACK
  return sameLine || above
}

function lastTextBefore(scope: Element, el: Element, box: DOMRect) {
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
  let found = ""
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!(node.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) break
    const text = collapse(node.textContent ?? "")
    const parent = node.parentElement
    if (!text || text.length > TEXT_MAX || !parent || parent.closest(TEXT_ENTRY) || !shown(parent)) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    if (near(range, box)) found = text
  }
  return found
}

function precedingText(el: Element) {
  const box = el.getBoundingClientRect()
  if (box.width <= 1 && box.height <= 1) return ""
  let scope = el.parentElement
  for (let level = 0; scope && scope !== document.body && level < LEVELS; level++) {
    const text = lastTextBefore(scope, el, box)
    if (text) return text
    if (scope.matches(GROUPS)) break
    scope = scope.parentElement
  }
  return ""
}

function wrapsOtherFields(root: Element, el: Element) {
  return [...root.querySelectorAll(FIELDS)].some((other) => other !== el && !el.contains(other) && !other.contains(el) && shown(other))
}

function componentName(el: Element) {
  if (!hasLive()) return ""
  let around: { root: Element; props: Record<string, string> }[]
  try {
    around = liveSource().propsAt?.(el) ?? []
  } catch {
    return ""
  }
  for (const { root, props } of around) {
    if (wrapsOtherFields(root, el)) return ""
    const name = NAMING_PROPS.map((key) => props[key]).find(Boolean)
    if (name) return name
  }
  return ""
}

function pagerItems(el: Element) {
  const item = el.parentElement && el.parentElement.children.length === 1 && el.parentElement !== document.body ? el.parentElement : el
  const group = item.parentElement
  if (!group) return null
  return [...group.children].map((child) => (child.matches(PAGER_ITEM) ? child : child.querySelector(PAGER_ITEM))).filter((child) => child !== null)
}

function pagerName(el: Element): Inferred | null {
  if (textOf(el) || !el.querySelector("svg, img, i, [class*=icon i]")) return null
  const items = pagerItems(el)
  if (!items?.some((item) => (item.getAttribute("aria-current") ?? "false") !== "false")) return null
  const numbered = items.map((item) => PAGE_NUMBER.test(textOf(item)))
  const first = numbered.indexOf(true)
  const last = numbered.lastIndexOf(true)
  const at = items.indexOf(el)
  if (first < 0 || at < 0 || items.some((item, index) => (index < first || index > last) && textOf(item))) return null
  const names = at < first ? PAGER_START[first - 1] : at > last ? PAGER_END[items.length - last - 2] : undefined
  const name = names?.[at < first ? at : at - last - 1]
  return name ? { name, from: "pager" } : null
}

function inferName(el: Element): Inferred | null {
  const header = columnHeader(el)
  if (header) return { name: header, from: "column header" }
  const placeholder = collapse(el.getAttribute("placeholder") ?? el.getAttribute("aria-placeholder") ?? "")
  if (placeholder) return { name: placeholder, from: "placeholder" }
  const text = precedingText(el)
  if (text) return { name: text, from: "preceding text" }
  const fromProps = componentName(el)
  if (fromProps) return { name: fromProps, from: "component props" }
  return null
}

export { columnBox, columnHeaderAbove, inferName, type Inferred, isColumnHeader, pagerName, semanticHeader, SLACK }
