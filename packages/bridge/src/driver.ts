import userEvent from "@testing-library/user-event"
import { computeAccessibleDescription } from "dom-accessibility-api"
import type { Value } from "@agent-ui/types"
import { dateFieldRole, dateFieldValue, iso, keysFor, nativeDate, nativeValue, orderOf, parseRange, parseWhen, partReads, runsOf, sameDay, type Segment, segmentsOf, type When } from "./dates"
import { opensPicker } from "./finder"
import { counted, type Listed, listboxOf, listedOptions } from "./options"
import { checkedOf, type Control, isAutocomplete, isDisabled, isShown, label, nameOf, readControl, readControls, sortHeader, targetOf, valueOf } from "./reader"
import { setSlider, setThumbs } from "./slider"
import { collapse, hasWords, quote, sameNumber, sameWords, words } from "./text"
import { activeDeep, hitAt, isHTML, isTag } from "./dom"

type Outcome = { ok: true; did: string; el?: HTMLElement } | { ok: false; message: string }

type Watch = { check(): string | null; did(): string }

type Miss = { ok: false; message: string; unmatched?: boolean }

type Picked = { ok: true; did: string; already?: boolean }

type Before = { text: string | null; active: Element | null }

type Day = { el: HTMLElement; when: When; outside: boolean }

const QUIET_MS = 30
const SETTLE_MAX_MS = 800
const ANIMATION_MAX_MS = 600
const BUSY_MAX_MS = 5_000
const BUSY_POLL_MS = 50
const BUSY = "[aria-busy=true], [role=progressbar]:not([aria-valuenow])"
const LIST_OPTIONS = "[role=option], [role=menuitem], [role=menuitemradio], [role=menuitemcheckbox], [role=treeitem]"
const LOOSE_OPTIONS = `${LIST_OPTIONS}, button, [role=button], li`
const OPTION_REACH = 480
const OPTION_SIDE = 240
const OPTIONS_SHOWN = 20
const SCROLL_STEPS = 100
const SCROLL_PART = 0.9
const OPTIONS_DUE_MS = 5_000
const EMPTY_POPUP_MS = 1_000
const FIELD_PARTS = "input, select, textarea, label"
const BOX_LEVELS = 4
const NESTED = "[role=group], [role=treeitem], [role=menu], [role=listbox], [role=row]"
const LAYER_SKIP = "[role=menu], [role=listbox], [data-agent-ui], script, style, template"
const LAYERS = "[role=dialog], [role=alertdialog], dialog[open], [role=menu], [role=listbox]"
const INVALID_SCOPE = "form, [role=form], [role=dialog], [role=alertdialog]"
const SORTS: Record<string, string> = { ascending: "sorted ascending", descending: "sorted descending", other: "sorted", none: "not sorted" }
const DIRECTIONS: Record<string, string> = { ascending: "ascending", asc: "ascending", descending: "descending", desc: "descending" }
const SORT_PRESSES = 3
const EDITOR = "input, textarea, select, [contenteditable=true], [contenteditable=''], [role=textbox], [role=combobox], [role=spinbutton]"
const PICKER_LAYERS = "[role=dialog], [role=grid], [role=application]"
const DAY_CELLS = "button, [role=button], [role=gridcell], td"
const MONTH_STEPS = 240
const NEXT_WORDS = ["next", "forward", "later", "following"]
const PREVIOUS_WORDS = ["previous", "prev", "back", "backward", "earlier"]
const CONFIRM_WORDS = new Set(["ok", "done", "apply", "accept", "select", "set", "save", "confirm", "choose"])
const LOADING_WORDS = /\b(loading|saving|sending|submitting|working|processing|fetching|please wait)\b|…$|\.\.\.$/i
const MODIFIERS: Record<string, string> = {
  meta: "Meta", cmd: "Meta", command: "Meta", "⌘": "Meta", win: "Meta", super: "Meta",
  control: "Control", ctrl: "Control", "⌃": "Control",
  alt: "Alt", option: "Alt", opt: "Alt", "⌥": "Alt",
  shift: "Shift", "⇧": "Shift",
}
const KEY_NAMES: Record<string, string> = {
  escape: "Escape", esc: "Escape", enter: "Enter", return: "Enter", tab: "Tab", space: " ", spacebar: " ",
  backspace: "Backspace", delete: "Delete", del: "Delete", insert: "Insert", home: "Home", end: "End",
  pageup: "PageUp", pagedown: "PageDown", arrowup: "ArrowUp", arrowdown: "ArrowDown", arrowleft: "ArrowLeft", arrowright: "ArrowRight",
  up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", "↑": "ArrowUp", "↓": "ArrowDown", "←": "ArrowLeft", "→": "ArrowRight",
  plus: "+",
}
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

const people = new WeakMap<Document, ReturnType<typeof userEvent.setup>>()
const guarded = new WeakSet<HTMLElement>()
const stuck = new WeakSet<Element>()

function user(on: Element | null = activeDeep()) {
  const doc = on?.ownerDocument ?? document
  let person = people.get(doc)
  if (!person) {
    const view = doc.defaultView
    const proto = view?.HTMLElement.prototype
    const native = proto && !guarded.has(proto) ? { focus: proto.focus, blur: proto.blur } : null
    const clipboard = view && Object.getOwnPropertyDescriptor(view.navigator, "clipboard")
    person = userEvent.setup({ delay: null, pointerEventsCheck: 0, document: doc })
    if (proto && native) keepNativeWithoutWindow(proto, native)
    if (view) keepClipboard(view, clipboard)
    people.set(doc, person)
  }
  return person
}

// user-event's setup puts a test stub on navigator.clipboard, which would cut the app's own copy and paste off from the real clipboard
function keepClipboard(view: Window, own: PropertyDescriptor | null | undefined) {
  if (own) Object.defineProperty(view.navigator, "clipboard", own)
  else Reflect.deleteProperty(view.navigator, "clipboard")
}

// user-event's focus patch dispatches events through the element's window, which is null once its frame is removed
function keepNativeWithoutWindow(proto: HTMLElement, native: Pick<HTMLElement, "focus" | "blur">) {
  guarded.add(proto)
  const patched = { focus: proto.focus, blur: proto.blur }
  Object.defineProperties(proto, {
    focus: {
      configurable: true,
      writable: true,
      value(this: HTMLElement, options?: FocusOptions) {
        return (this.ownerDocument.defaultView ? patched : native).focus.call(this, options)
      },
    },
    blur: {
      configurable: true,
      writable: true,
      value(this: HTMLElement) {
        return (this.ownerDocument.defaultView ? patched : native).blur.call(this)
      },
    },
  })
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function busyNow() {
  return [...document.querySelectorAll(BUSY)].filter((el) => !stuck.has(el) && !el.closest("[data-agent-ui]") && isShown(el))
}

async function settle() {
  await frame()
  await frame()
  await quiet()
  const running = document
    .getAnimations()
    .filter((animation) => animation.playState === "running" && animation.effect?.getComputedTiming().endTime !== Infinity)
  if (running.length) {
    await Promise.race([Promise.allSettled(running.map((animation) => animation.finished)), wait(ANIMATION_MAX_MS)])
  }
  if (!busyNow().length) return
  const until = performance.now() + BUSY_MAX_MS
  while (performance.now() < until && busyNow().length) await wait(BUSY_POLL_MS)
  for (const el of busyNow()) stuck.add(el)
  await quiet()
}

function quiet() {
  return new Promise<void>((resolve) => {
    let timer = setTimeout(done, QUIET_MS)
    const cap = setTimeout(done, SETTLE_MAX_MS)
    const observer = new MutationObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(done, QUIET_MS)
    })
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
    function done() {
      observer.disconnect()
      clearTimeout(timer)
      clearTimeout(cap)
      resolve()
    }
  })
}

function pointTarget(el: HTMLElement): HTMLElement {
  const box = el.getBoundingClientRect()
  if (box.width > 1 && box.height > 1) return el
  if (el.getAttribute("role") === "combobox") {
    for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
      const around = up.getBoundingClientRect()
      if (around.width > 1 && around.height > 1) return up
    }
  }
  const label =
    (isTag(el, "input") && el.labels?.[0]) || el.closest("label") || el.parentElement
  return (label as HTMLElement | null) ?? el
}

function typed(text: string) {
  return text.replace(/[{[]/g, "$&$&")
}

function ownText(el: Element): DOMRect | null {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue
    const nested = node.parentElement?.closest(NESTED)
    if (nested && nested !== el && el.contains(nested)) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const rect = range.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) return rect
  }
  return null
}

function pointOf(el: HTMLElement) {
  const box = (el.querySelector(NESTED) ? ownText(el) : null) ?? el.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

function aimAt(target: HTMLElement) {
  const point = pointOf(target)
  const hit = hitAt(target, point.x, point.y)
  return { ...point, hit }
}

function aim(el: HTMLElement) {
  const target = pointTarget(el)
  let { x, y, hit } = aimAt(target)
  if (!hit || !target.contains(hit)) {
    const view = target.ownerDocument.defaultView ?? window
    const outside = y < 0 || y > view.innerHeight || x < 0 || x > view.innerWidth
    if (outside) {
      target.scrollIntoView({ block: "nearest", inline: "nearest" })
      ;({ x, y, hit } = aimAt(target))
    }
  }
  const at = hit && target.contains(hit) ? hit : target
  return { at, coords: { x, y, clientX: x, clientY: y } }
}

async function click(el: HTMLElement) {
  const { at, coords } = aim(el)
  await user(at).pointer([{ target: at, coords }, { keys: "[MouseLeft]", target: at, coords }])
  await settle()
}

async function hover(el: HTMLElement) {
  const { at, coords } = aim(el)
  await user(at).pointer({ target: at, coords })
  await settle()
}

async function rightClick(el: HTMLElement) {
  const { at, coords } = aim(el)
  await user(at).pointer([{ target: at, coords }, { keys: "[MouseRight]", target: at, coords }])
  await settle()
}

async function key(keys: string) {
  await user().keyboard(keys)
  await settle()
}

function keyName(part: string): string | null {
  const name = KEY_NAMES[part.toLowerCase()]
  if (name) return name
  if (/^f([1-9]|1[0-2])$/i.test(part)) return part.toUpperCase()
  return [...part].length === 1 ? part : null
}

function comboKeys(combo: string): string | null {
  const parts = combo.split(/(?<=.)\+/).map((part) => part.trim())
  const last = parts.pop()
  if (!last) return null
  const held: string[] = []
  for (const part of parts) {
    const modifier = MODIFIERS[part.toLowerCase()]
    if (!modifier) return null
    held.push(modifier)
  }
  const name = keyName(last)
  if (!name) return null
  const shifted = held.includes("Shift")
  const main = name.length === 1 ? (shifted ? name.toUpperCase() : held.length ? name.toLowerCase() : name) : name
  const typedKey = main.length === 1 ? (/[{[]/.test(main) ? main + main : main) : `{${main}}`
  return `${held.map((modifier) => `{${modifier}>}`).join("")}${typedKey}${held.reverse().map((modifier) => `{/${modifier}}`).join("")}`
}

function keySequence(keys: string): { combo: string; typed: string }[] | null {
  const combos = keys.trim().split(/\s+/).filter(Boolean)
  if (!combos.length) return null
  const typedKeys = combos.map((combo) => ({ combo, typed: comboKeys(combo) }))
  return typedKeys.every((typedKey) => typedKey.typed !== null) ? (typedKeys as { combo: string; typed: string }[]) : null
}

async function slide(name: string) {
  await user().keyboard(`{${name}}`)
  await frame()
}

async function fillThumbs(thumbs: Control[], value: string): Promise<Outcome> {
  return setThumbs(thumbs, value, slide, settle)
}

function fresh(control: Control) {
  return control.el.isConnected ? readControl(control.el) : control
}

function show(value: Value) {
  if (typeof value === "boolean") return value ? "on" : "off"
  return value === null ? "empty" : quote(String(value))
}

function idsOf(el: Element | null) {
  if (!el) return []
  return `${el.getAttribute("aria-controls") ?? ""} ${el.getAttribute("aria-owns") ?? ""}`.split(/\s+/).filter(Boolean)
}

function innermost(elements: HTMLElement[]) {
  return elements.filter((el) => !elements.some((other) => other !== el && el.contains(other)))
}

function closeTo(el: Element, box: DOMRect) {
  const rect = el.getBoundingClientRect()
  const below = rect.top - box.bottom
  const above = box.top - rect.bottom
  return (
    Math.max(below, above) <= OPTION_REACH &&
    rect.right >= box.left - OPTION_SIDE &&
    rect.left <= box.right + OPTION_SIDE
  )
}

function fieldBox(el: Element) {
  let box = el
  for (let up = el.parentElement, level = 0; up && up !== document.body && level < BOX_LEVELS; up = up.parentElement, level++) {
    if ([...up.querySelectorAll(FIELD_PARTS)].some((other) => other !== el && !other.contains(el))) break
    box = up
  }
  return box
}

function popupsOf(control: Control) {
  const owner = control.el.parentElement?.closest("[role=combobox]") ?? null
  return [...idsOf(control.el), ...idsOf(owner)]
    .map((id) => document.getElementById(id))
    .filter((popup): popup is HTMLElement => popup !== null && isShown(popup))
}

function loading(control: Control) {
  const scopes = [fieldBox(control.el), ...popupsOf(control)]
  if (scopes.some((scope) => scope.matches(BUSY) || scope.querySelector(BUSY))) return true
  return document.getAnimations().some((animation) => {
    const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null
    return (
      animation.playState === "running" &&
      animation.effect?.getComputedTiming().endTime === Infinity &&
      target !== null &&
      target.isConnected &&
      scopes.some((scope) => scope.contains(target))
    )
  })
}

async function optionsDue(control: Control) {
  const start = performance.now()
  let waited = false
  while (performance.now() - start < OPTIONS_DUE_MS) {
    if (optionsFor(control).some((option) => option.matches(LIST_OPTIONS))) break
    const pending = loading(control) || (isOpen(control) && performance.now() - start < EMPTY_POPUP_MS)
    if (!pending) break
    waited = true
    await wait(BUSY_POLL_MS)
  }
  if (waited) await settle()
  return waited
}

function optionsFor(control: Control): HTMLElement[] {
  const { el } = control
  const owner = el.parentElement?.closest("[role=combobox]") ?? null
  const popups = [...idsOf(el), ...idsOf(owner)]
    .map((id) => document.getElementById(id))
    .filter((popup): popup is HTMLElement => popup !== null && isShown(popup))
  const lists = [...document.querySelectorAll<HTMLElement>("[role=listbox], [role=menu]")].filter(
    (list) => isShown(list) && !list.contains(el) && !list.closest("[data-agent-ui]")
  )
  const box = el.getBoundingClientRect()
  const strict = popups.length > 0 || lists.length > 0
  const roots = popups.length
    ? popups
    : lists.length
      ? [lists.at(-1)!]
      : [...document.body.children].filter(
          (child) => !child.contains(el) && !child.matches("[data-agent-ui], script, style, template")
        )
  const found = roots.flatMap((root) => [...root.querySelectorAll<HTMLElement>(strict ? LIST_OPTIONS : LOOSE_OPTIONS)])
  return innermost(found.filter((option) => isShown(option) && !option.contains(el) && (strict || closeTo(option, box))))
}

function common(a: string, b: string) {
  let at = 0
  while (at < a.length && at < b.length && a[at] === b[at]) at++
  return at
}

function byCloseness(names: string[], text: string) {
  const wanted = words(text)
  const score = (name: string) => wanted.reduce((sum, part) => sum + Math.max(0, ...words(name).map((word) => common(word, part))), 0)
  return names
    .map((name, at) => ({ name, at, shared: score(name) }))
    .sort((a, b) => b.shared - a.shared || a.at - b.at)
    .map((option) => option.name)
}

function listing(names: string[], text: string, total = names.length) {
  const shown = byCloseness([...new Set(names)], text).slice(0, OPTIONS_SHOWN)
  const more = total - shown.length
  return `${shown.map(quote).join(", ")}${more > 0 ? ` and ${more} more` : ""}`
}

function editable(el: Element): el is HTMLInputElement | HTMLTextAreaElement {
  return (isTag(el, "input") || isTag(el, "textarea")) && !el.readOnly && !el.disabled && el.getAttribute("aria-readonly") !== "true"
}

async function clearField(el: HTMLElement) {
  if (!editable(el) || el.getRootNode() === el.ownerDocument) return user(el).clear(el)
  // user-event's clear checks ownerDocument.activeElement, which is the host when the field is in a shadow root
  el.focus()
  el.select()
  if (el.value !== "") await user(el).keyboard("{Backspace}")
}

function chosen(value: Value, name: string) {
  const text = String(value ?? "")
  return sameWords(text, name) || text.split(", ").some((part) => sameWords(part, name))
}

function isOpen(control: Control) {
  return control.el.getAttribute("aria-expanded") === "true"
}

async function close(control: Control) {
  if (isOpen(control)) await key("{Escape}")
}

async function restoreFocus(active: Element | null) {
  const now = activeDeep()
  if (now === active) return
  if (!isHTML(active) || active === document.body || !active.isConnected) {
    if (isHTML(now)) now.blur()
    return
  }
  const wasOpen = active.getAttribute("aria-expanded") === "true"
  active.focus({ preventScroll: true })
  await settle()
  if (!wasOpen && active.getAttribute("aria-expanded") === "true") await key("{Escape}")
}

function before(control: Control): Before {
  return { text: editable(control.el) ? control.el.value : null, active: activeDeep() }
}

async function putBack(control: Control, was: Before) {
  const { el } = control
  await close(control)
  if (was.text !== null && editable(el) && el.isConnected && el.value !== was.text) {
    await clearField(el)
    if (was.text !== "") await user(el).type(el, typed(was.text), { skipClick: true })
    await settle()
  }
  const shown = el.isConnected ? optionsFor(control).filter((option) => option.matches(LIST_OPTIONS)).map(nameOf).filter(Boolean) : []
  if (isOpen(control) || (shown.length && el.getAttribute("aria-expanded") === null)) await key("{Escape}")
  await restoreFocus(was.active)
  await settle()
  return shown
}

function shownOptions(control: Control) {
  const popup = popupOf(control)
  const inside = popup ? optionsIn(popup) : []
  return inside.length ? inside : optionsFor(control)
}

async function allOptions(control: Control): Promise<Listed | null> {
  const listed = listedOptions(control.el)
  if (listed?.names.length) return listed
  const { el } = control
  if (control.role !== "combobox" || !el.hasAttribute("aria-expanded") || control.disabled || control.secret || control.confirm !== undefined || editable(el)) {
    return listed
  }
  const was = before(control)
  const opening = !isOpen(control)
  if (opening) await click(el)
  if (!isOpen(control)) {
    await restoreFocus(was.active)
    return null
  }
  const found = counted(shownOptions(control))
  if (opening) await close(control)
  await restoreFocus(was.active)
  return found
}

async function missed(control: Control, was: Before, miss: Miss, text: string): Promise<Outcome> {
  const shown = await putBack(control, was)
  if (!miss.unmatched) return { ok: false, message: miss.message }
  const listed = await allOptions(fresh(control))
  const options = listed?.names.length ? listed : shown.length ? { names: shown, total: shown.length } : null
  return {
    ok: false,
    message: options ? `${miss.message}. Its options, closest first: ${listing(options.names, text, options.total)}` : miss.message,
  }
}

function noOption(control: Control, text: string): Miss {
  return { ok: false, message: `in ${quote(control.name)} there is no option ${quote(text)}`, unmatched: true }
}

function fits(control: Control, text: string, names: string[]): Miss {
  return { ok: false, message: `in ${quote(control.name)} ${quote(text)} fits ${names.length} options: ${names.map(quote).join(", ")}` }
}

function scroller(control: Control): HTMLElement | null {
  for (let at = shownOptions(control)[0]?.parentElement ?? null; at && at !== document.body; at = at.parentElement) {
    if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at
  }
  return null
}

async function typeAhead(control: Control, label: string) {
  const prefix = label.match(/^[\p{L}\p{N}]+/u)?.[0]
  const active = activeDeep()
  const popup = popupOf(control)
  if (!prefix || !active || !(control.el.contains(active) || popup?.contains(active))) return []
  if (editable(active)) return []
  await user().keyboard(typed(prefix))
  await settle()
  return pickOption(shownOptions(control), label)
}

async function scrollFor(control: Control, label: string) {
  const list = scroller(control)
  const start = list?.scrollTop ?? 0
  const ahead = await typeAhead(control, label)
  if (ahead.length) return ahead
  if (!list) return []
  for (let step = 0; step < SCROLL_STEPS && list.scrollTop + list.clientHeight < list.scrollHeight - 1; step++) {
    list.scrollTop += Math.max(1, list.clientHeight * SCROLL_PART)
    await settle()
    const picked = pickOption(shownOptions(control), label)
    if (picked.length) return picked
  }
  list.scrollTop = start
  await settle()
  return []
}

async function optionFor(control: Control, label: string) {
  const picked = pickOption(shownOptions(control), label)
  return picked.length ? picked : scrollFor(control, label)
}

function tookPick(control: Control, picked: string, text: string) {
  const { el } = control
  if (!el.isConnected || !isShown(el)) return true
  const value = String(valueOf(fresh(control)) ?? "")
  if (hasWords(words(value), words(picked)) || (text && hasWords(words(value), words(text)))) return true
  const around = control.rowEl ?? el.parentElement?.parentElement?.parentElement ?? null
  return around !== null && hasWords(words(around.textContent ?? ""), words(picked))
}

async function typeAndPick(control: Control, text: string, mustPick: boolean): Promise<Picked | Miss | null> {
  const { el } = control
  const was = valueOf(control)
  const listed = listedOptions(el) !== null
  await clearField(el)
  if (text !== "") await user(el).type(el, typed(text), { skipClick: true })
  await settle()
  const loaded = await optionsDue(control)
  let options = optionsFor(control)
  if (!options.length && mustPick && (await open(control))) options = optionsFor(control)
  if (!options.length && !mustPick) {
    await close(control)
    if (listed && (await dropsUnlisted(control, text))) return noOption(control, text)
    return loaded ? { ok: true, did: `typed ${quote(text)}, but its suggestions offered no option for it, so none was picked` } : null
  }
  if (!options.length) return noOption(control, text)
  const named = options.map((option) => ({ el: option, name: nameOf(option) })).filter((option) => option.name)
  const exact = named.filter((option) => sameWords(option.name, text))
  const start = words(text).join(" ")
  const containing = exact.length ? exact : named.filter((option) => words(option.name).join(" ").startsWith(start))
  if (!exact.length && containing.length !== 1) {
    return containing.length ? fits(control, text, containing.map((option) => option.name)) : noOption(control, text)
  }
  const [picked] = containing
  if (chosen(was, picked.name)) return { ok: true, did: `${quote(picked.name)} was already chosen`, already: true }
  await click(picked.el)
  if (!tookPick(control, picked.name, text)) {
    return { ok: false, message: `picked ${quote(picked.name)} in ${quote(control.name)}, but it didn't take: it reads ${show(valueOf(fresh(control)))}` }
  }
  await close(control)
  return {
    ok: true,
    did: exact.length ? `filled ${quote(text)} and picked the option ${quote(picked.name)}` : `typed ${quote(text)} and picked the option ${quote(picked.name)}`,
  }
}

async function pickFromList(control: Control, label: string): Promise<Picked | Miss> {
  if (!(await open(control))) return { ok: false, message: `${quote(control.name)} didn't open its options` }
  const picked = await optionFor(control, label)
  if (picked.length !== 1) return picked.length ? fits(control, label, picked.map((option) => option.name)) : noOption(control, label)
  const [option] = picked
  if (chosen(valueOf(fresh(control)), option.name)) return { ok: true, did: `${quote(option.name)} was already chosen`, already: true }
  await click(option.el)
  await close(control)
  const after = valueOf(fresh(control))
  if (!hasWords(words(String(after ?? "")), words(option.name)) && !hasWords(words(String(after ?? "")), words(label))) {
    return { ok: false, message: `choosing ${quote(label)} in ${quote(control.name)} didn't take: it reads ${show(after)}` }
  }
  return { ok: true, did: `chose ${quote(sameWords(option.name, label) ? label : option.name)}` }
}

async function dropsUnlisted(control: Control, text: string) {
  const { el } = control
  if (activeDeep() !== el) return false
  el.blur()
  await settle()
  return el.isConnected && String(valueOf(fresh(control)) ?? "") !== text
}

async function fill(control: Control, value: string): Promise<Outcome> {
  const { el } = control
  if (control.role === "datefield" || control.role === "timefield") return fillSegments(control, value)
  if (control.role === "button" && opensPicker(el)) return fillCalendar(control, value)
  if (nativeDate(el)) return fillNative(control, el, value)
  if (control.role === "slider") return setSlider(control, value, slide, settle)
  const listed = !control.secret && isAutocomplete(el)
  if (listed && !editable(el)) {
    return choose(control, value)
  } else if (listed) {
    const was = before(control)
    const picked = await typeAndPick(control, value, false)
    if (picked && !picked.ok) return missed(control, was, picked, value)
    if (picked) {
      if (picked.already) await putBack(control, was)
      return { ok: true, did: picked.did }
    }
  } else {
    await clearField(el)
    if (!editable(el)) await settle()
    if (!editable(el) && collapse(el.textContent ?? "") !== "") await replaceAll(el, value)
    else if (value !== "") await user(el).type(el, typed(value), { skipClick: true })
    await settle()
  }
  const now = fresh(control)
  if (control.secret) {
    const length = isTag(el, "input") ? el.value.length : 0
    return length === value.length
      ? { ok: true, did: "filled (secret, value not shown)" }
      : { ok: false, message: `filling ${quote(control.name)} didn't take` }
  }
  const after = valueOf(now)
  if (String(after) !== value && !(control.role === "spinbutton" && sameNumber(String(after), value)) && !(!editable(el) && sameText(String(after ?? ""), value))) {
    return { ok: false, message: `filling ${quote(control.name)} didn't take: it reads ${show(after)}` }
  }
  return { ok: true, did: `filled ${quote(value)}` }
}

function sameText(a: string, b: string) {
  return a.replace(/\s+/g, "") === b.replace(/\s+/g, "")
}

async function replaceAll(el: HTMLElement, value: string) {
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "Meta" : "Control"
  el.focus()
  await user().keyboard(`{${mod}>}a{/${mod}}`)
  await settle()
  if (value === "") await user().keyboard("{Backspace}")
  else await user().paste(value)
}

async function fillNative(control: Control, el: HTMLInputElement, value: string): Promise<Outcome> {
  const when = parseWhen(value)
  const formatted = when ? nativeValue(el.type, when) : null
  if (formatted === null) {
    return { ok: false, message: `${quote(control.name)} takes a ${el.type === "time" ? "time" : el.type === "month" ? "month and year" : el.type === "date" ? "date" : "date and time"}: ${quote(value)} doesn't read as one` }
  }
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
  el.focus()
  setter?.call(el, formatted)
  el.dispatchEvent(new Event("input", { bubbles: true }))
  el.dispatchEvent(new Event("change", { bubbles: true }))
  await settle()
  if (el.value !== formatted) return { ok: false, message: `filling ${quote(control.name)} didn't take: it reads ${show(el.value)}` }
  return { ok: true, did: formatted === value ? `filled ${quote(value)}` : `filled ${quote(value)}; it reads ${quote(formatted)}` }
}

function partNames(parts: string[]) {
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
}

function dateWords(control: Control) {
  return control.role === "timefield" ? "a time" : "a date"
}

async function fillSegments(control: Control, text: string): Promise<Outcome> {
  const runs = runsOf(segmentsOf(control.el))
  const order = orderOf(runs[0] ?? [])
  const one = runs.length === 1 ? parseWhen(text, order) : null
  const values = runs.length > 1 ? parseRange(text, order) : one ? [one] : null
  if (!values) {
    return {
      ok: false,
      message:
        runs.length > 1
          ? `${quote(control.name)} holds a start and an end date: fill both at once, like "2027-04-01 – 2027-04-10", or each end, like ${quote(`${control.name} start`)}, not ${quote(text)} alone`
          : `${quote(text)} doesn't read as ${dateWords(control)} for ${control.kind} ${quote(control.name)}`,
    }
  }
  const twelve = (run: Segment[]) => run.some((segment) => segment.part === "meridiem")
  const missing = new Set<string>()
  runs.forEach((run, at) => run.forEach((segment) => segment.part && keysFor(segment.part, values[at], twelve(run)) === null && missing.add(segment.part)))
  if (missing.size) return { ok: false, message: `${control.kind} ${quote(control.name)} needs a ${partNames([...missing])}, and ${quote(text)} has none` }
  for (const [at, run] of runs.entries()) await typeRun(control, run, values[at])
  const field = control.el.isConnected ? control.el : (relocate(control)?.el ?? control.el)
  const reads = dateFieldValue(field)
  const now = runsOf(segmentsOf(field))
  const took = now.length === values.length && now.every((run, at) => run.every((segment) => partReads(segment, values[at], twelve(run))))
  if (!took) return { ok: false, message: `filling ${quote(control.name)} with ${quote(text)} didn't take: it reads ${show(reads)}` }
  return { ok: true, did: `filled ${quote(text)}; it reads ${show(reads)}` }
}

function monthYear(text: string): When | null {
  const when = parseWhen(text)
  return when && when.month !== undefined && when.year !== undefined && when.day === undefined ? when : null
}

function gridMonth(grid: Element, popup: Element): When | null {
  const named = monthYear(nameOf(grid))
  if (named) return named
  for (const el of popup.querySelectorAll<HTMLElement>("*")) {
    if (el.childElementCount || !isShown(el)) continue
    const found = monthYear(el.textContent ?? "")
    if (found) return found
  }
  return null
}

function dayCells(popup: Element): Day[] {
  const shown = [...popup.querySelectorAll<HTMLElement>(DAY_CELLS)].filter(isShown)
  const outside = (el: Element) => el.hasAttribute("data-outside") || el.getAttribute("aria-disabled") === "true" || el.matches(":disabled")
  const named = innermost(shown.filter((el) => {
    const when = parseWhen(nameOf(el))
    return when?.day !== undefined && when.month !== undefined && when.year !== undefined
  }))
  if (named.length) return named.map((el) => ({ el, when: parseWhen(nameOf(el))!, outside: outside(el) }))
  const days: Day[] = []
  for (const grid of popup.querySelectorAll("[role=grid], table")) {
    const month = gridMonth(grid, popup)
    if (!month) continue
    for (const el of innermost([...grid.querySelectorAll<HTMLElement>(DAY_CELLS)].filter(isShown))) {
      const text = collapse(el.textContent ?? "")
      if (/^\d{1,2}$/.test(text)) days.push({ el, when: { year: month.year, month: month.month, day: Number(text) }, outside: outside(el) })
    }
  }
  return days
}

function shownMonth(days: Day[]) {
  const counts = new Map<number, number>()
  for (const { when, outside } of days) {
    if (outside) continue
    const at = when.year! * 12 + when.month! - 1
    counts.set(at, (counts.get(at) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

function monthText(at: number) {
  return `${MONTH_NAMES[at % 12]} ${Math.floor(at / 12)}`
}

function arrowOf(popup: Element, days: Day[], later: boolean) {
  const cells = days.map((day) => day.el)
  const buttons = [...popup.querySelectorAll<HTMLElement>("button, [role=button]")].filter(
    (button) => isShown(button) && !cells.some((cell) => cell === button || cell.contains(button) || button.contains(cell))
  )
  const wanted = later ? NEXT_WORDS : PREVIOUS_WORDS
  const named = buttons.filter((button) => words(nameOf(button)).some((word) => wanted.includes(word)))
  if (named.length) return named.find((button) => words(nameOf(button)).includes("month")) ?? named[0]
  const top = Math.min(...cells.map((cell) => cell.getBoundingClientRect().top))
  const wordless = buttons
    .filter((button) => !words(nameOf(button)).some((word) => /\p{L}/u.test(word)) && button.getBoundingClientRect().bottom <= top)
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
  if (wordless.length < 2) return null
  return later ? wordless.at(-1)! : wordless[0]
}

async function walkTo(popup: Element, want: When, name: string): Promise<{ ok: true; el: HTMLElement } | { ok: false; message: string }> {
  const target = want.year! * 12 + want.month! - 1
  for (let step = 0; step <= MONTH_STEPS; step++) {
    const days = dayCells(popup)
    const hits = days.filter((day) => sameDay(day.when, want)).sort((a, b) => Number(a.outside) - Number(b.outside))
    if (hits.length) {
      const [hit] = hits
      if (hit.el.getAttribute("aria-disabled") === "true" || hit.el.matches(":disabled")) {
        return { ok: false, message: `the calendar of ${quote(name)} shows ${iso(want)}, but that day can't be picked` }
      }
      await click(hit.el)
      return { ok: true, el: hit.el }
    }
    const shown = shownMonth(days)
    if (shown === null) return { ok: false, message: `the calendar of ${quote(name)} shows no days that name their date` }
    const arrow = arrowOf(popup, days, target > shown)
    if (!arrow) return { ok: false, message: `the calendar of ${quote(name)} shows ${monthText(shown)} and has no button to the ${target > shown ? "next" : "previous"} month` }
    await click(arrow)
  }
  return { ok: false, message: `the calendar of ${quote(name)} didn't reach ${monthText(target)} within ${MONTH_STEPS} months` }
}

function pickerPopup(control: Control, before: Set<Element>) {
  for (const id of idsOf(control.el)) {
    const popup = document.getElementById(id)
    if (popup && isShown(popup)) return popup
  }
  const fresh = [...document.querySelectorAll(PICKER_LAYERS)].filter((layer) => isShown(layer) && !before.has(layer) && !layer.contains(control.el))
  return fresh.find((layer) => !fresh.some((other) => other !== layer && other.contains(layer))) ?? null
}

function confirmIn(popup: Element) {
  return [...popup.querySelectorAll<HTMLElement>("button, [role=button]")].find((button) => isShown(button) && CONFIRM_WORDS.has(words(nameOf(button)).join(" "))) ?? null
}

function pickedValue(el: HTMLElement) {
  const group = el.parentElement?.closest("[role=group]")
  return (group && dateFieldRole(group) ? dateFieldValue(group) : null) ?? valueOf(readControl(el))
}

function readsAs(el: HTMLElement, wanted: When[]) {
  const texts = [String(pickedValue(el) ?? ""), collapse(el.textContent ?? ""), nameOf(el)]
  return texts.some((text) => {
    const found = wanted.length > 1 ? parseRange(text) : [parseWhen(text)]
    return found !== null && found.length === wanted.length && found.every((when, at) => when !== null && sameDay(when, wanted[at]))
  })
}

async function fillCalendar(control: Control, text: string): Promise<Outcome> {
  const range = parseRange(text)
  const one = range ? null : parseWhen(text)
  const wanted = range ?? (one ? [one] : [])
  if (!wanted.length || wanted.some((when) => when.day === undefined || when.month === undefined || when.year === undefined)) {
    return { ok: false, message: `${control.kind} ${quote(control.name)} can only fill a date from its calendar, and ${quote(text)} isn't a date with a day, month and year` }
  }
  const before = new Set(document.querySelectorAll(PICKER_LAYERS))
  if (control.el.getAttribute("aria-expanded") !== "true") await click(control.el)
  const popup = pickerPopup(control, before)
  if (!popup || !dayCells(popup).length) {
    if (popup) await key("{Escape}")
    return { ok: false, message: `pressing ${quote(control.name)} opened no calendar to pick ${quote(text)} from` }
  }
  for (const when of wanted) {
    const walked = await walkTo(popup, when, control.name)
    if (!walked.ok) {
      await key("{Escape}")
      return walked
    }
  }
  const confirm = popup.isConnected && isShown(popup) ? confirmIn(popup) : null
  if (confirm) await click(confirm)
  if (popup.isConnected && isShown(popup)) await key("{Escape}")
  const now = relocate(control) ?? control
  const picked = wanted.map(iso).join(" and ")
  if (!readsAs(now.el, wanted)) {
    return { ok: false, message: `picked ${picked} in the calendar of ${quote(control.name)}, but it didn't take: it reads ${show(pickedValue(now.el))}` }
  }
  return { ok: true, did: `opened its calendar and picked ${picked}${confirm ? `, then pressed ${quote(nameOf(confirm))}` : ""}; it reads ${show(pickedValue(now.el))}` }
}

function isRange(control: Control) {
  if (control.role === "datefield") return runsOf(segmentsOf(control.el)).length === 2
  return control.role === "button" && opensPicker(control.el)
}

function endWord(end: 0 | 1) {
  return end === 0 ? "start" : "end"
}

async function typeRun(control: Control, run: Segment[], when: When) {
  const twelve = run.some((segment) => segment.part === "meridiem")
  for (const segment of run) {
    if (!segment.part) continue
    segment.el.focus()
    await user().keyboard(keysFor(segment.part, when, twelve)!)
    await settle()
  }
  const active = activeDeep()
  if (isHTML(active) && control.el.contains(active)) active.blur()
  await settle()
}

async function fillRangeEnd(control: Control, text: string, end: 0 | 1): Promise<Outcome> {
  if (control.role === "datefield") {
    const run = runsOf(segmentsOf(control.el))[end]
    const when = parseWhen(text, orderOf(run))
    if (!when) return { ok: false, message: `${quote(text)} doesn't read as a date for the ${endWord(end)} of ${quote(control.name)}` }
    const missing = run.filter((segment) => segment.part && keysFor(segment.part, when, false) === null).map((segment) => segment.part!)
    if (missing.length) return { ok: false, message: `the ${endWord(end)} of ${quote(control.name)} needs a ${partNames(missing)}, and ${quote(text)} has none` }
    await typeRun(control, run, when)
    const field = control.el.isConnected ? control.el : (relocate(control)?.el ?? control.el)
    const now = runsOf(segmentsOf(field))[end] ?? []
    const twelve = now.some((segment) => segment.part === "meridiem")
    const reads = dateFieldValue(field)
    if (!now.length || !now.every((segment) => partReads(segment, when, twelve))) {
      return { ok: false, message: `filling the ${endWord(end)} of ${quote(control.name)} with ${quote(text)} didn't take: it reads ${show(reads)}` }
    }
    return { ok: true, did: `filled its ${endWord(end)} with ${quote(text)}; it reads ${show(reads)}` }
  }
  const when = parseWhen(text)
  if (!when || when.day === undefined || when.month === undefined || when.year === undefined) {
    return { ok: false, message: `${quote(text)} isn't a date with a day, month and year for the ${endWord(end)} of ${quote(control.name)}` }
  }
  const open = control.el.getAttribute("aria-expanded") === "true" ? pickerPopup(control, new Set()) : null
  if (end === 0) {
    const before = new Set(document.querySelectorAll(PICKER_LAYERS))
    if (open) await key("{Escape}")
    await click(control.el)
    const popup = pickerPopup(control, before)
    if (!popup || !dayCells(popup).length) return { ok: false, message: `pressing ${quote(control.name)} opened no calendar to pick ${quote(text)} from` }
    const walked = await walkTo(popup, when, control.name)
    if (!walked.ok) {
      await key("{Escape}")
      return walked
    }
    if (popup.isConnected && isShown(popup)) return { ok: true, did: `opened its calendar and picked ${iso(when)} as the start; the calendar stays open for the end` }
    return readsAs(control.el, [when])
      ? { ok: true, did: `opened its calendar and picked ${iso(when)}; it reads ${show(pickedValue(control.el))}` }
      : { ok: false, message: `picked ${iso(when)} in the calendar of ${quote(control.name)}, but it didn't take: it reads ${show(pickedValue(control.el))}` }
  }
  if (!open) {
    const start = parseRange(String(pickedValue(control.el) ?? ""))?.[0] ?? null
    if (!start) return { ok: false, message: `${quote(control.name)} has no start yet: fill its start first, or both at once, like "2027-07-01 – 2027-07-14"` }
    return fillCalendar(control, `${iso(start)} – ${iso(when)}`)
  }
  const walked = await walkTo(open, when, control.name)
  if (!walked.ok) {
    await key("{Escape}")
    return walked
  }
  const confirm = open.isConnected && isShown(open) ? confirmIn(open) : null
  if (confirm) await click(confirm)
  if (open.isConnected && isShown(open)) await key("{Escape}")
  const now = relocate(control) ?? control
  const range = parseRange(String(pickedValue(now.el) ?? ""))
  if (!range || !sameDay(range[1], when)) {
    return { ok: false, message: `picked ${iso(when)} as the end in the calendar of ${quote(control.name)}, but it didn't take: it reads ${show(pickedValue(now.el))}` }
  }
  return { ok: true, did: `picked ${iso(when)} as the end; it reads ${show(pickedValue(now.el))}` }
}

function popupOf(control: Control) {
  const ids = (control.el.getAttribute("aria-controls") ?? "").split(/\s+/).filter(Boolean)
  for (const id of ids) {
    const popup = document.getElementById(id)
    if (popup && isShown(popup)) return popup
  }
  const own = listboxOf(control.el)
  if (own && isShown(own)) return own
  const listboxes = [...document.querySelectorAll("[role=listbox]")].filter(isShown)
  return listboxes.at(-1) ?? null
}

function optionsIn(popup: Element) {
  return [...popup.querySelectorAll<HTMLElement>("[role=option]")].filter(isShown)
}

function pickOption(options: HTMLElement[], label: string) {
  const named = options.map((el) => ({ el, name: nameOf(el) }))
  const exact = named.filter((option) => sameWords(option.name, label))
  if (exact.length) return exact
  return named.filter((option) => hasWords(words(option.name), words(label)))
}

async function open(control: Control) {
  if (control.el.getAttribute("aria-expanded") === "true") return true
  await click(control.el)
  if (control.el.getAttribute("aria-expanded") === "true") return true
  control.el.focus()
  await key("{Enter}")
  if (control.el.getAttribute("aria-expanded") === "true") return true
  await key("{ArrowDown}")
  return control.el.getAttribute("aria-expanded") === "true"
}

async function choose(control: Control, label: string): Promise<Outcome> {
  const { el } = control
  if (isTag(el, "select")) {
    const options = [...el.options].filter((option) => sameWords(option.label, label) || hasWords(words(option.label), words(label)))
    if (options.length !== 1) {
      const all = [...el.options].map((option) => option.label)
      return { ok: false, message: `${quote(control.name)} has no single option ${quote(label)}. Its options, closest first: ${listing(all, label)}` }
    }
    await user(el).selectOptions(el, options[0])
    await settle()
    const after = valueOf(fresh(control))
    if (!hasWords(words(String(after ?? "")), words(label))) {
      return { ok: false, message: `choosing ${quote(label)} in ${quote(control.name)} didn't take: it reads ${show(after)}` }
    }
    return { ok: true, did: `chose ${quote(label)}` }
  }
  const was = before(control)
  const outcome = editable(el) && isAutocomplete(el) ? await typeAndPick(control, label, true) : await pickFromList(control, label)
  if (!outcome) return missed(control, was, noOption(control, label), label)
  if (!outcome.ok) return missed(control, was, outcome, label)
  if (outcome.already) await putBack(control, was)
  return { ok: true, did: outcome.did }
}

async function chooseOption(control: Control, option: string, on: boolean): Promise<Outcome> {
  const was = before(control)
  const value = valueOf(control)
  if (!(await open(control))) return { ok: false, message: `${quote(control.name)} didn't open its options` }
  const picked = await optionFor(control, option)
  if (picked.length !== 1) {
    return missed(control, was, picked.length ? fits(control, option, picked.map((found) => found.name)) : noOption(control, option), option)
  }
  const [found] = picked
  if (chosen(value, found.name) === on) {
    await putBack(control, was)
    return { ok: true, did: `${quote(found.name)} was already ${on ? "chosen" : "not chosen"}` }
  }
  await click(found.el)
  await putBack(control, was)
  const after = valueOf(fresh(control))
  if (chosen(after, found.name) !== on) {
    return { ok: false, message: `${on ? "choosing" : "removing"} ${quote(found.name)} in ${quote(control.name)} didn't take: it reads ${show(after)}` }
  }
  return { ok: true, did: `${on ? "chose" : "removed"} ${quote(found.name)}` }
}

async function toggleNativeOption(control: Control, on: boolean): Promise<Outcome> {
  const option = control.el as HTMLOptionElement
  const select = option.closest("select")
  if (!select) return { ok: false, message: `option ${quote(control.name)} isn't in a select` }
  if (option.selected === on) return { ok: true, did: `${quote(control.name)} was already ${on ? "chosen" : "not chosen"}` }
  if (on) await user(select).selectOptions(select, option)
  else if (select.multiple) await user(select).deselectOptions(select, option)
  else return { ok: false, message: `${quote(control.name)} is the choice of a single select: choose another option instead` }
  await settle()
  if (option.selected !== on) return { ok: false, message: `${on ? "choosing" : "removing"} ${quote(control.name)} didn't take` }
  return { ok: true, did: `${on ? "chose" : "removed"} ${quote(control.name)}` }
}

function pressedOf(el: Element) {
  const pressed = el.getAttribute("aria-pressed")
  return pressed === null ? null : pressed === "true"
}

function stateWord(el: Element) {
  const state = el.getAttribute("data-state")
  if (state === "checked" || state === "on") return true
  if (state === "unchecked" || state === "off") return false
  return null
}

function relocate(control: Control): Control | null {
  if (control.el.isConnected) return readControl(control.el)
  const controls = readControls().controls.filter((other) => other.role === control.role)
  const target = targetOf(control)
  const byTarget = controls.filter((other) => targetOf(other) === target)
  if (byTarget.length === 1) return byTarget[0]
  const key = label(control)
  const same = controls.filter((other) => label(other) === key)
  return same.length === 1 ? same[0] : null
}

async function toggle(control: Control, on: boolean): Promise<Outcome> {
  const read = (el: Element) => checkedOf(el) ?? pressedOf(el) ?? stateWord(el)
  const before = read(control.el)
  if (before === on) {
    return { ok: true, did: `was already ${on ? "on" : "off"}` }
  }
  await click(control.el)
  let now = relocate(control)
  if (!now || read(now.el) !== on) {
    await settle()
    now = relocate(control)
  }
  const after = now ? read(now.el) : null
  if (after !== on) {
    return { ok: false, message: `turning ${quote(control.name)} ${on ? "on" : "off"} didn't take: it is still ${show(after === true)}` }
  }
  return { ok: true, did: `turned ${on ? "on" : "off"}`, ...(now && now.el !== control.el ? { el: now.el } : {}) }
}

function outsideLayers() {
  const parts: string[] = []
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) parts.push(child.textContent ?? "")
      else if (child instanceof Element && !child.matches(LAYER_SKIP)) {
        if (child instanceof HTMLInputElement || child instanceof HTMLTextAreaElement) parts.push(`[${child.value}${child instanceof HTMLInputElement && child.checked ? "*" : ""}]`)
        walk(child)
      }
    }
  }
  walk(document.body)
  return collapse(parts.join(" "))
}

function shownLayers() {
  return new Set([...document.querySelectorAll(LAYERS)].filter(isShown))
}

function watchMenuItem(control: Control): Watch {
  const at = location.href
  const text = outsideLayers()
  const layers = shownLayers()
  const menu = control.el.closest("[role=menu], [role=menubar]")
  return {
    check() {
      if (location.href !== at || (menu?.isConnected && isShown(menu))) return null
      if ([...shownLayers()].some((layer) => !layers.has(layer))) return null
      if (outsideLayers() !== text) return null
      return `pressing ${quote(control.name)} closed the menu, but nothing else on the page changed, so the item didn't run`
    },
    did: () => "pressed",
  }
}

function watchBranch(control: Control): Watch {
  const at = location.href
  const expanded = control.el.getAttribute("aria-expanded")
  const selected = control.el.getAttribute("aria-selected")
  const read = () => relocate(control)?.el ?? null
  return {
    check() {
      const el = read()
      if (!el || location.href !== at) return null
      if (el.getAttribute("aria-expanded") !== expanded || el.getAttribute("aria-selected") !== selected) return null
      return `pressing ${quote(control.name)} changed nothing: it is still ${expanded === "true" ? "open" : "closed"}`
    },
    did() {
      const now = read()?.getAttribute("aria-expanded")
      return now !== expanded ? `pressed; it is now ${now === "true" ? "open" : "closed"}` : "pressed"
    },
  }
}

function sortOf(el: Element | null) {
  const sort = el?.getAttribute("aria-sort") ?? "none"
  return SORTS[sort] ?? sort
}

function headerNow(control: Control) {
  const now = relocate(control)
  return now ? sortHeader(now) : null
}

function watchHeader(control: Control): Watch {
  const at = location.href
  const before = sortOf(sortHeader(control))
  return {
    check() {
      const header = headerNow(control)
      if (!header || location.href !== at || sortOf(header) !== before) return null
      return `pressing ${control.kind} ${quote(control.name)} changed nothing: it is still ${before}`
    },
    did: () => `pressed; the column is now ${sortOf(headerNow(control))}`,
  }
}

function sortDirection(value: string) {
  return DIRECTIONS[words(value).join(" ")] ?? null
}

async function sortTo(control: Control, value: string): Promise<Outcome> {
  const direction = sortDirection(value)
  if (!direction) return { ok: false, message: `${control.kind} ${quote(control.name)} sorts "ascending" or "descending", not ${quote(value)}` }
  if (control.disabled) return { ok: false, message: `${quote(control.name)} is disabled` }
  const seen = [sortOf(sortHeader(control))]
  if (sortHeader(control)?.getAttribute("aria-sort") === direction) return { ok: true, did: `the column was already ${SORTS[direction]}` }
  for (let presses = 1; presses <= SORT_PRESSES; presses++) {
    const now = relocate(control)
    if (!now) break
    await click(now.el)
    const header = headerNow(control)
    if (!header) break
    if (header.getAttribute("aria-sort") === direction) {
      return { ok: true, did: `pressed it ${presses} time${presses === 1 ? "" : "s"}; the column is now ${SORTS[direction]}` }
    }
    seen.push(sortOf(header))
  }
  return { ok: false, message: `pressing ${control.kind} ${quote(control.name)} never sorted it ${direction}: it went ${seen.join(", then ")}` }
}

function cellEditor(cell: Element) {
  return [...cell.querySelectorAll<HTMLElement>(EDITOR)].find((el) => isShown(el) && !(el instanceof HTMLInputElement && ["checkbox", "radio", "button", "hidden"].includes(el.type))) ?? null
}

function cellText(cell: Element) {
  return collapse(cell.textContent ?? "")
}

async function openEditor(find: () => Element | null) {
  const cell = find()
  if (!(cell instanceof HTMLElement)) return null
  const already = cellEditor(cell)
  if (already) return already
  await click(cell)
  const clicked = find()
  if (clicked && cellEditor(clicked)) return cellEditor(clicked)
  if (clicked instanceof HTMLElement) {
    clicked.focus()
    await key("{Enter}")
  }
  const entered = find()
  if (entered && cellEditor(entered)) return cellEditor(entered)
  if (entered instanceof HTMLElement) {
    await user(entered).dblClick(entered)
    await settle()
  }
  const doubled = find()
  return doubled ? cellEditor(doubled) : null
}

async function fillCell(control: Control, value: string, find: () => Element | null): Promise<Outcome> {
  if (control.disabled) return { ok: false, message: `${quote(control.name)} is disabled` }
  const editor = await openEditor(find)
  if (!editor) return { ok: false, message: `${quote(control.name)} didn't open an editor: a click, Enter and a double click left the cell as text` }
  const filled = await fill(readControl(editor, editor.getAttribute("role") ?? undefined), value)
  if (!filled.ok) return filled
  const open = find()
  const still = open ? cellEditor(open) : null
  if (still) {
    if (activeDeep() !== still) still.focus()
    await key("{Enter}")
  }
  const cell = find()
  if (!cell) return { ok: false, message: `${quote(control.name)} left the page after filling it` }
  const left = cellEditor(cell)
  if (left) return { ok: false, message: `filled ${quote(value)} in ${quote(control.name)}, but Enter didn't commit it: the cell is still being edited` }
  const text = cellText(cell)
  if (text !== value && !sameNumber(text.replace(/[^\d.-]/g, ""), value) && !sameWords(text, value)) {
    return { ok: false, message: `filling ${quote(control.name)} didn't take: the cell reads ${show(text)}` }
  }
  return { ok: true, did: `opened the cell's editor, ${filled.did} and committed it; the cell reads ${show(text)}`, ...(cell instanceof HTMLElement ? { el: cell } : {}) }
}

function invalidIn(scope: Element) {
  return [...scope.querySelectorAll<HTMLElement>("[aria-invalid=true]")].filter((el) => el.matches(FIELD_PARTS) || el.getAttribute("role") !== null).filter(isShown)
}

function errorOf(field: HTMLElement, before: string | undefined) {
  const ids = (field.getAttribute("aria-errormessage") ?? "").split(/\s+/).filter(Boolean)
  const message = collapse(ids.map((id) => document.getElementById(id)?.textContent ?? "").join(" "))
  if (message) return message
  const name = nameOf(field)
  const described = collapse(computeAccessibleDescription(field))
  if (described && described !== name) return described
  return before && name.startsWith(before) && name.length > before.length ? collapse(name.slice(before.length)) : ""
}

function watchSubmit(control: Control): Watch {
  const scope = control.el.closest(INVALID_SCOPE)
  const at = location.href
  const shown = () => new Set(scope ? readControls(scope).controls.map((other) => other.el) : [])
  const before = shown()
  const names = new Map(scope ? [...scope.querySelectorAll(FIELD_PARTS)].map((el) => [el, nameOf(el)] as const) : [])
  return {
    check() {
      if (!scope?.isConnected || location.href !== at) return null
      const invalid = invalidIn(scope)
      if (!invalid.length) return null
      const now = shown()
      if (now.size !== before.size || [...now].some((el) => !before.has(el))) return null
      const errors = invalid.map((field) => {
        const name = names.get(field) || nameOf(field)
        const error = errorOf(field, names.get(field))
        return error ? `${quote(name)} says ${quote(error)}` : quote(name)
      })
      return `pressing ${quote(control.name)} didn't go on: the page stayed as it was, with ${invalid.length === 1 ? "an invalid field" : "invalid fields"}: ${errors.join(", ")}`
    },
    did: () => "pressed",
  }
}

function watchPress(control: Control): Watch | null {
  const { el, role } = control
  if (role === "menuitem" && !el.hasAttribute("aria-haspopup")) return watchMenuItem(control)
  if (role === "treeitem" && el.hasAttribute("aria-expanded")) return watchBranch(control)
  if (sortHeader(control)) return watchHeader(control)
  if (role === "button" && el.closest(INVALID_SCOPE)) return watchSubmit(control)
  return null
}

function loadingNow(el: HTMLElement, name: string) {
  if (!el.isConnected) return false
  if (el.getAttribute("aria-busy") === "true") return true
  const now = nameOf(el)
  return now !== name && (isDisabled(el) || LOADING_WORDS.test(now))
}

async function whileLoading(el: HTMLElement, name: string) {
  if (!loadingNow(el, name)) return
  const until = performance.now() + BUSY_MAX_MS
  while (performance.now() < until && loadingNow(el, name)) await wait(BUSY_POLL_MS)
  await settle()
}

async function press(control: Control): Promise<Outcome> {
  if (control.disabled) {
    return { ok: false, message: `${quote(control.name)} is disabled` }
  }
  const watch = watchPress(control)
  const name = nameOf(control.el)
  await click(control.el)
  await whileLoading(control.el, name)
  const problem = watch?.check() ?? null
  if (problem) return { ok: false, message: problem }
  return { ok: true, did: watch?.did() ?? "pressed" }
}

export { allOptions, choose, chooseOption, click, fill, fillCell, fillThumbs, toggleNativeOption, fillRangeEnd, hover, isRange, key, keySequence, open, rightClick, type Outcome, press, relocate, settle, show, sortTo, toggle, user, whileLoading }
