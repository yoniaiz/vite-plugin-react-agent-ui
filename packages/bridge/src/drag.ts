import { computeAccessibleDescription, computeAccessibleName } from "dom-accessibility-api"
import { settle, user } from "./driver"
import { isDisabled, isMarkedHidden, isShown, readControl, textOutsideControls } from "./reader"
import { collapse, hasWords, quote, sameWords, words } from "./text"

type Position = "before" | "after"

type Item = { el: HTMLElement; grip: HTMLElement; name: string; list: Element; query?: string }

type List = { el: Element; name: string; items: Item[] }

type Where = { list: List; index: number }

type Destination = { list: List | null; zone: Element; listName: string; item: Item | null; at: "start" | "end" | null; position: Position | null }

type Plan = { item: Item; destination: Destination; confirm?: string; control: string }

type Outcome = { ok: true; did: string; before: string; after: string } | { ok: false; message: string }

type Point = { x: number; y: number }

type Box = { left: number; right: number; top: number; bottom: number; aim?: Point }

const MARKED = "[draggable=true], [aria-roledescription], [data-rfd-drag-handle-draggable-id], [aria-describedby]"
const LOOSE = "li, [role=listitem], [role=row], [role=option], [role=treeitem]"
const HEADINGS = "h1, h2, h3, h4, h5, h6, [role=heading]"
const NAMED_LISTS = "[aria-label], [aria-labelledby]"
const ROLE_WORDS = /drag|sort|mov|reorder/i
const HOW_WORDS = /drag|space ?bar|pick (it )?up|lift|reorder/i
const START_WORDS = new Set(["top", "start", "first", "beginning"])
const END_WORDS = new Set(["bottom", "end", "last"])
const LIST_LEVELS = 3
const KEY_PRESSES = 60
const AXIS_FLIPS = 2
const POINTER_STEPS = 16
const PUBLISH_MS = 20
const NAME_CAP = 80
const LISTED = 12
const PATH_WORDS: Record<string, string> = { keyboard: "with the keyboard", "drag events": "with HTML5 drag events", pointer: "with the pointer" }
const KEYS = {
  space: [" ", "Space", 32],
  escape: ["Escape", "Escape", 27],
  left: ["ArrowLeft", "ArrowLeft", 37],
  up: ["ArrowUp", "ArrowUp", 38],
  right: ["ArrowRight", "ArrowRight", 39],
  down: ["ArrowDown", "ArrowDown", 40],
} as const

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function nameOf(el: Element) {
  return collapse(textOutsideControls(el) || computeAccessibleName(el)).slice(0, NAME_CAP)
}

function advertised(el: Element) {
  if (el.hasAttribute("data-rfd-drag-handle-draggable-id")) return true
  if (ROLE_WORDS.test(el.getAttribute("aria-roledescription") ?? "")) return true
  return el.hasAttribute("aria-describedby") && HOW_WORDS.test(computeAccessibleDescription(el))
}

function marked(el: Element) {
  return el.getAttribute("draggable") === "true" || advertised(el)
}

function usable(el: Element) {
  return !el.closest("[data-agent-ui]") && isShown(el) && !isMarkedHidden(el)
}

function itemFor(el: HTMLElement): Item {
  const outer = (el.closest("[data-rfd-draggable-id]") as HTMLElement | null) ?? el
  return { el: outer, grip: el, name: nameOf(outer), list: outer.parentElement ?? document.body }
}

function items(): Item[] {
  const found = [...document.querySelectorAll<HTMLElement>(MARKED)].filter((el) => marked(el) && usable(el))
  const outer = found.filter((el) => !found.some((other) => other !== el && other.contains(el) && !el.matches("[data-rfd-drag-handle-draggable-id]")))
  const all = outer.map(itemFor)
  const seen = new Set<Element>()
  return all.filter((item) => (seen.has(item.el) ? false : (seen.add(item.el), true)))
}

function looseItems(): Item[] {
  return [...document.querySelectorAll<HTMLElement>(LOOSE)].filter(usable).map((el) => ({ el, grip: el, name: nameOf(el), list: el.parentElement ?? document.body }))
}

function headingText(el: Element) {
  return collapse(computeAccessibleName(el) || el.textContent || "")
}

function headingBefore(el: Element) {
  let nearest: Element | null = null
  for (const heading of document.querySelectorAll(HEADINGS)) {
    if (heading.contains(el) || !(heading.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue
    if (isShown(heading)) nearest = heading
  }
  return nearest
}

function listName(container: Element, all: Item[]) {
  const inside = (el: Element) => all.some((item) => item.el.contains(el))
  for (let up: Element | null = container, level = 0; up && up !== document.body && level <= LIST_LEVELS; up = up.parentElement, level++) {
    if (up.matches(NAMED_LISTS)) {
      const name = collapse(computeAccessibleName(up))
      if (name) return name
    }
    if (all.some((item) => up!.contains(item.el) && !container.contains(item.el))) break
    const heading = [...up.querySelectorAll(HEADINGS)].find((el) => !inside(el) && isShown(el))
    if (heading) return headingText(heading)
  }
  const before = headingBefore(container)
  return before ? headingText(before) : ""
}

function listsOf(all: Item[]): List[] {
  const lists = new Map<Element, Item[]>()
  for (const item of all) lists.set(item.list, [...(lists.get(item.list) ?? []), item])
  return [...lists].map(([el, members]) => ({ el, name: listName(el, all), items: members }))
}

function fits<T>(options: T[], text: string, nameOf: (option: T) => string) {
  const exact = options.filter((option) => sameWords(nameOf(option), text))
  if (exact.length) return exact
  const wanted = words(text)
  return wanted.length ? options.filter((option) => hasWords(words(nameOf(option)), wanted)) : []
}

function listing(names: string[]) {
  const shown = [...new Set(names.filter(Boolean))]
  const more = shown.length > LISTED ? ` and ${shown.length - LISTED} more` : ""
  return `${shown.slice(0, LISTED).map((name) => quote(name)).join(", ")}${more}`
}

function findSource(text: string): Item | string {
  const segments = text.split(">").map((segment) => segment.trim()).filter(Boolean)
  const name = segments.pop() ?? ""
  for (const pool of [items(), looseItems()]) {
    const lists = listsOf(pool)
    const inPlace = pool.filter((item) => segments.every((segment) => hasWords(words(lists.find((list) => list.el === item.list)?.name ?? ""), words(segment))))
    const found = fits(inPlace, name, (item) => item.name)
    if (found.length === 1) return { ...found[0], query: text }
    if (found.length > 1) return `${quote(text)} fits ${found.length} items: ${listing(found.map((item) => item.name))}. Put the list's name first, like "${lists[0]?.name || "List"} > ${name}"`
  }
  const known = items()
  return known.length
    ? `nothing that can be dragged is called ${quote(text)}. Items that can be dragged: ${listing(known.map((item) => item.name))}`
    : `nothing on the page is called ${quote(text)} or says it can be dragged`
}

function zoneOf(heading: Element) {
  const box = heading.getBoundingClientRect()
  for (let up = heading.parentElement; up && up !== document.body; up = up.parentElement) {
    if (up.getBoundingClientRect().height > box.height * 1.5) return up
  }
  return heading.parentElement ?? heading
}

function findDestination(source: Item, text: string, position: Position | null): Destination | string {
  const segments = text.split(">").map((segment) => segment.trim()).filter(Boolean)
  const last = words(segments.at(-1) ?? "")
  const at = last.length === 1 && START_WORDS.has(last[0]) ? "start" : last.length === 1 && END_WORDS.has(last[0]) ? "end" : null
  if (at) segments.pop()
  const all = items().length ? items() : looseItems()
  const lists = listsOf(all)
  const words_ = segments.join(" ")
  const own = lists.find((list) => list.el === source.list) ?? null
  if (!words_) return own ? { list: own, zone: own.el, listName: own.name, item: null, at: at ?? "start", position: null } : `${quote(text)} names no list`
  const named = fits(lists, words_, (list) => list.name)
  if (named.length === 1 && !(position && fits(all, words_, (item) => item.name).length)) {
    const list = named[0]
    return { list, zone: list.el, listName: list.name, item: null, at, position: null }
  }
  const others = all.filter((item) => item.el !== source.el)
  const targets = fits(others, words_, (item) => item.name)
  if (targets.length === 1 && !at) {
    const item = targets[0]
    const list = lists.find((candidate) => candidate.el === item.list)!
    return { list, zone: list.el, listName: list.name, item, at: null, position }
  }
  if (targets.length > 1) return `${quote(words_)} fits ${targets.length} items: ${listing(targets.map((item) => item.name))}`
  const headings = [...document.querySelectorAll(`${HEADINGS}, ${NAMED_LISTS}`)].filter((el) => usable(el) && sameWords(headingText(el), words_))
  if (headings.length === 1) {
    const zone = headings[0].matches(HEADINGS) ? zoneOf(headings[0]) : headings[0]
    const list = lists.find((candidate) => zone.contains(candidate.el)) ?? null
    return { list, zone: list?.el ?? zone, listName: headingText(headings[0]), item: null, at, position: null }
  }
  return `there is no list or item called ${quote(words_)} to drag onto. Lists: ${listing(lists.map((list) => list.name))}`
}

function plan(sourceText: string, destinationText: string, position: Position | null): Plan | string {
  const item = findSource(sourceText)
  if (typeof item === "string") return item
  if (isDisabled(item.grip) || isDisabled(item.el)) return `${quote(item.name)} is disabled, so it can't be dragged`
  const destination = findDestination(item, destinationText, position)
  if (typeof destination === "string") return destination
  const source = readControl(item.el)
  const onto = readControl((destination.item?.el ?? destination.zone) as HTMLElement)
  const confirm = source.confirm ?? onto.confirm
  const from = listsOf(items()).find((list) => list.el === item.list)?.name
  const control = `item ${quote(item.name)}${from ? ` in ${quote(from)}` : ""} to ${destination.item ? `${destination.position ?? "the place of"} ${quote(destination.item.name)}` : quote(destination.listName)}${destination.at ? ` (${destination.at === "start" ? "top" : "bottom"})` : ""}`
  return { item, destination, control, ...(confirm !== undefined ? { confirm } : {}) }
}

function refind(query: string): Item | null {
  const found = findSource(query)
  return typeof found === "string" ? null : found
}

function whereIs(item: Item): Where | null {
  const all = items().length ? items() : looseItems()
  const lists = listsOf(all)
  const list = lists.find((candidate) => candidate.el === item.list)
  if (!list) return null
  return { list, index: list.items.findIndex((other) => other.el === item.el) }
}

function wantedIndex(source: Item, destination: Destination, list: List) {
  const others = list.items.filter((item) => item.el !== source.el)
  if (destination.item) {
    const index = others.findIndex((item) => item.el === destination.item!.el || item.name === destination.item!.name)
    if (index < 0) return null
    if (destination.position === "before") return index
    if (destination.position === "after") return index + 1
    const same = list.el === source.list
    const from = list.items.findIndex((item) => item.el === source.el)
    return same && from <= index ? index + 1 : index
  }
  if (destination.at === "start") return 0
  if (destination.at === "end") return others.length
  return null
}

function currentList(destination: Destination): List | null {
  const all = items().length ? items() : looseItems()
  const lists = listsOf(all)
  if (destination.list && destination.list.el.isConnected) {
    const same = lists.find((list) => list.el === destination.list!.el)
    if (same) return same
  }
  const byName = lists.filter((list) => list.name === destination.listName)
  if (byName.length === 1) return byName[0]
  return lists.find((list) => destination.zone.contains(list.el)) ?? null
}

function placed(name: string, destination: Destination, want: number | null) {
  const item = refind(name)
  if (!item) return { ok: false, where: null }
  const where = whereIs(item)
  const list = currentList(destination)
  if (!where || !list || where.list.el !== list.el) return { ok: false, where }
  return { ok: want === null || where.index === want, where }
}

function center(el: Element): Point {
  const box = el.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

function boxOf(el: Element): Box {
  const box = el.getBoundingClientRect()
  return { left: box.left, right: box.right, top: box.top, bottom: box.bottom }
}

function goalOf(source: Item, destination: Destination): Box {
  const list = currentList(destination)
  const zone = boxOf(list?.el ?? destination.zone)
  const height = source.el.getBoundingClientRect().height
  if (!list) return zone
  const want = wantedIndex(source, destination, list)
  const same = list.el === source.list
  const members = list.items
  const others = members.filter((item) => item.el !== source.el)
  if (same) {
    const index = want ?? members.length - 1
    const slot = members[Math.min(index, members.length - 1)]
    const box = boxOf(slot.el)
    return want === null ? zone : box
  }
  if (!others.length) return zone
  const index = want ?? others.length
  if (index < others.length) {
    const box = boxOf(others[index].el)
    return { ...box, aim: { x: (box.left + box.right) / 2, y: box.top + (box.bottom - box.top) / 4 } }
  }
  const lastBox = boxOf(others[others.length - 1].el)
  const top = lastBox.bottom
  return { left: lastBox.left, right: lastBox.right, top, bottom: Math.min(Math.max(zone.bottom, top + height), top + height * 1.5) }
}

function inside(point: Point, box: Box) {
  return point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom
}

function middle(box: Box): Point {
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }
}

function keyEvent(type: string, key: keyof typeof KEYS) {
  const [name, code, keyCode] = KEYS[key]
  const event = new KeyboardEvent(type, { key: name, code, bubbles: true, cancelable: true, composed: true })
  for (const field of ["keyCode", "which"]) Object.defineProperty(event, field, { get: () => keyCode })
  return event
}

async function press(key: keyof typeof KEYS) {
  const target = document.activeElement ?? document.body
  target.dispatchEvent(keyEvent("keydown", key))
  ;(document.activeElement ?? document.body).dispatchEvent(keyEvent("keyup", key))
  await settle()
}

async function byKeyboard(item: Item, goal: Box) {
  item.grip.focus()
  await press("space")
  const flips = { x: 0, y: 0 }
  let last: { x: number; y: number } = { x: 0, y: 0 }
  const dead = { x: false, y: false }
  for (let presses = 0; presses < KEY_PRESSES; presses++) {
    const el = item.el.isConnected ? item.el : (refind(item.query ?? item.name)?.el ?? item.el)
    const at = center(el)
    if (inside(at, goal)) break
    const target = middle(goal)
    const horizontal = !dead.x && (at.x < goal.left || at.x > goal.right)
    const axis = horizontal ? "x" : !dead.y ? "y" : null
    if (!axis) break
    const sign = Math.sign((axis === "x" ? target.x - at.x : target.y - at.y)) || 1
    if (last[axis] && last[axis] !== sign) flips[axis] += 1
    if (flips[axis] > AXIS_FLIPS) {
      dead[axis] = true
      continue
    }
    last = { ...last, [axis]: sign }
    await press(axis === "x" ? (sign > 0 ? "right" : "left") : sign > 0 ? "down" : "up")
    const now = center(el.isConnected ? el : (refind(item.query ?? item.name)?.el ?? el))
    if (Math.abs(now.x - at.x) < 1 && Math.abs(now.y - at.y) < 1) dead[axis] = true
  }
  const el = item.el.isConnected ? item.el : (refind(item.query ?? item.name)?.el ?? item.el)
  await press(inside(center(el), goal) ? "space" : "escape")
  if (el.isConnected && el.getAttribute("aria-pressed") === "true") await press("escape")
}

function hitAt(point: Point) {
  return (document.elementFromPoint(point.x, point.y) as HTMLElement | null) ?? document.body
}

async function byPointer(item: Item, goal: Box) {
  const grip = center(item.grip)
  const body = center(item.el)
  const end = goal.aim ?? middle(goal)
  const to = { x: end.x + grip.x - body.x, y: end.y + grip.y - body.y }
  const coords = (point: Point) => ({ x: point.x, y: point.y, clientX: point.x, clientY: point.y })
  await user().pointer([{ target: item.grip, coords: coords(grip) }, { keys: "[MouseLeft>]", target: item.grip, coords: coords(grip) }])
  for (let step = 1; step <= POINTER_STEPS; step++) {
    const point = { x: grip.x + ((to.x - grip.x) * step) / POINTER_STEPS, y: grip.y + ((to.y - grip.y) * step) / POINTER_STEPS }
    await user().pointer({ target: hitAt(point), coords: coords(point) })
    await frame()
  }
  for (const nudge of [1, 0]) {
    const point = { x: to.x + nudge, y: to.y + nudge }
    await user().pointer({ target: hitAt(point), coords: coords(point) })
    await frame()
  }
  await user().pointer({ keys: "[/MouseLeft]", target: hitAt(to), coords: coords(to) })
  await settle()
}

function dragEvent(type: string, data: DataTransfer, point: Point, related?: EventTarget | null) {
  return new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer: data, clientX: point.x, clientY: point.y, ...(related ? { relatedTarget: related } : {}) })
}

async function byDragEvents(item: Item, goal: Box) {
  const source = (item.grip.closest("[draggable=true]") ?? item.el.closest("[draggable=true]") ?? item.el) as HTMLElement
  const data = new DataTransfer()
  const start = center(source)
  const end = goal.aim ?? middle(goal)
  if (!source.dispatchEvent(dragEvent("dragstart", data, start))) return
  source.dispatchEvent(dragEvent("drag", data, start))
  await wait(PUBLISH_MS)
  let over: HTMLElement | null = null
  let accepted = false
  for (let step = 1; step <= POINTER_STEPS / 2; step++) {
    const point = { x: start.x + ((end.x - start.x) * step) / (POINTER_STEPS / 2), y: start.y + ((end.y - start.y) * step) / (POINTER_STEPS / 2) }
    const hit = hitAt(point)
    if (hit !== over) {
      over?.dispatchEvent(dragEvent("dragleave", data, point, hit))
      hit.dispatchEvent(dragEvent("dragenter", data, point, over))
      over = hit
    }
    accepted = !hit.dispatchEvent(dragEvent("dragover", data, point))
    source.isConnected && source.dispatchEvent(dragEvent("drag", data, point))
    await frame()
  }
  if (over && accepted) over.dispatchEvent(dragEvent("drop", data, end))
  else over?.dispatchEvent(dragEvent("dragleave", data, end))
  ;(source.isConnected ? source : document).dispatchEvent(dragEvent("dragend", data, end))
  await settle()
}

function moveText(name: string, from: Where | null, to: Where | null, path: string) {
  const by = PATH_WORDS[path] ?? path
  if (from && to && from.list.el === to.list.el) return `moved ${quote(name)} in ${quote(from.list.name || "its list")} from position ${from.index + 1} to ${to.index + 1} of ${to.list.items.length} ${by}`
  return `moved ${quote(name)} from ${placeText(from)} to ${placeText(to)} ${by}`
}

function placeText(where: Where | null) {
  if (!where) return "off the page"
  return `${where.list.name ? `${quote(where.list.name)} ` : "its list "}at position ${where.index + 1} of ${where.list.items.length}`
}

async function drag(planned: Plan): Promise<Outcome> {
  const { item: first, destination } = planned
  const name = first.query ?? first.name
  const before = whereIs(first)
  const paths: { name: string; run: (item: Item, goal: Box) => Promise<void>; when: (item: Item) => boolean }[] = [
    { name: "keyboard", run: byKeyboard, when: (item) => advertised(item.grip) },
    { name: "drag events", run: byDragEvents, when: (item) => item.grip.closest("[draggable=true]") !== null || item.el.closest("[draggable=true]") !== null },
    { name: "pointer", run: byPointer, when: () => true },
  ]
  const tried: string[] = []
  for (const path of paths) {
    const item = refind(name) ?? (first.el.isConnected ? first : null)
    if (!item) break
    if (!path.when(item)) continue
    const list = currentList(destination)
    const want = list ? wantedIndex(item, destination, list) : null
    const done = placed(name, destination, want)
    if (done.ok) return { ok: true, did: `${quote(name)} was already in ${placeText(done.where)}`, before: placeText(before), after: placeText(done.where) }
    tried.push(path.name)
    await path.run(item, goalOf(item, destination))
    const result = placed(name, destination, want)
    if (result.ok) {
      const from = placeText(before)
      return { ok: true, did: moveText(name, before, result.where, path.name), before: from, after: placeText(result.where) }
    }
  }
  const now = refind(name)
  const where = now ? whereIs(now) : null
  const moved = where && before && (where.list.el !== before.list.el || where.index !== before.index)
  const ways = tried.length ? `tried ${tried.map((path) => PATH_WORDS[path].replace(/^with /, "")).join(", then ")}` : "found no way to drag it"
  return {
    ok: false,
    message: moved
      ? `dragging ${quote(name)} to ${quote(destination.listName)} moved it, but not where asked: ${ways}; it is now in ${placeText(where)}`
      : `dragging ${quote(name)} to ${quote(destination.item?.name ?? destination.listName)} didn't move it: ${ways}; it is still in ${placeText(where ?? before)}, so the page may not take it there`,
  }
}

export { drag, plan, type Plan, type Position }
