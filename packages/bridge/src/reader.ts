import { computeAccessibleDescription, computeAccessibleName, getRole } from "dom-accessibility-api"
import type { Value } from "@agent-ui/types"
import { dateFieldRole, dateFieldValue, nativeDate, parseWhen } from "./dates"
import { allElements, closestDeep, composedParent, frameDocument, frameName, frameOrigin, framesShown, isElement, isFrame, isTag, outerOf } from "./dom"
import { inferName, pagerName } from "./naming"
import { FILE_NOTE, filePickers } from "./files"
import { SIGNATURE_NOTE, signaturePads } from "./signature"
import { collapse, hasWords, quote, sameWords, words } from "./text"

type Place = {
  kind: string
  name: string
  el: Element
  fromHeading?: boolean
}

type Control = {
  el: HTMLElement
  role: string
  kind: string
  name: string
  unnamed: boolean
  nameFrom?: string
  nth?: number
  target?: string
  row: string
  rowEl: Element | null
  places: Place[]
  popup: Element | null
  secret: boolean
  disabled: boolean
  hidden: boolean
  confirm?: string
  options?: string[]
  moreOptions?: number
}

type Marks = {
  confirm?: string
  secret: boolean
  hidden: boolean
}

const CONTROL_ROLES = new Set([
  "button",
  "link",
  "textbox",
  "searchbox",
  "combobox",
  "listbox",
  "option",
  "checkbox",
  "switch",
  "radio",
  "slider",
  "spinbutton",
  "tab",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "treeitem",
  "datefield",
  "timefield",
])

const PLACE_KINDS: Record<string, string> = {
  dialog: "dialog",
  alertdialog: "dialog",
  tabpanel: "tab",
  region: "section",
  group: "group",
  radiogroup: "group",
  menu: "menu",
  listbox: "list",
  form: "form",
  navigation: "navigation",
  datefield: "group",
  timefield: "group",
}

const KINDS: Record<string, string> = {
  textbox: "field",
  searchbox: "search field",
  combobox: "select",
  listbox: "list",
  spinbutton: "number field",
  menuitem: "menu item",
  menuitemcheckbox: "menu item",
  menuitemradio: "menu item",
  treeitem: "tree item",
  columnheader: "column header",
  gridcell: "cell",
  cell: "cell",
  datefield: "date field",
  timefield: "time field",
  signature: "signature pad",
  file: "file picker",
}

const KIND_SYNONYMS: Record<string, string[]> = {
  field: ["field", "input", "textbox", "text"],
  select: ["select", "dropdown", "combobox", "picker"],
  switch: ["switch", "toggle", "checkbox"],
  checkbox: ["checkbox", "check", "toggle", "switch"],
  "menu item": ["menu", "item", "menuitem"],
  button: ["button"],
  tab: ["tab"],
  option: ["option", "item"],
  dialog: ["dialog", "modal", "popup"],
  section: ["section", "panel", "accordion"],
  menu: ["menu"],
  list: ["list", "listbox"],
  "column header": ["column", "header", "heading"],
  "date field": ["date", "field", "picker", "input"],
  "time field": ["time", "field", "picker", "input"],
  "signature pad": ["signature", "pad", "sign"],
  "file picker": ["file", "files", "picker", "upload", "attach", "attachment", "dropzone"],
}

const INFERS = new Set(["textbox", "searchbox", "combobox", "listbox", "spinbutton", "slider", "checkbox", "switch", "radio", "datefield", "timefield"])

const SECRET_AUTOCOMPLETE = /\b(current-password|new-password|one-time-code|cc-number|cc-csc|cc-exp|cc-exp-month|cc-exp-year)\b/

const ROW_SELECTOR = "li, tr, [role=row], [role=listitem]"

const NOTE = "data-agent-note"
const NOTE_CAP = 400
const DESCRIPTION_CAP = 160
const ROW_CAP = 80
const CONFIRM = "data-agent-confirm"
const SECRET = "data-agent-secret"
const HIDDEN = "data-agent-hidden"
const CONFIRM_MAX = 200
const CONFIRM_DEFAULT = "This needs a person."
const BOX_LEVELS = 4
const OTHER_FIELDS = "input, select, textarea, label"
const LIVE = "[aria-live], [role=log], [role=status], [role=alert]"
const ITEM_LEVELS = 6
const ROW_BUTTONS = new Set(["button", "link"])
const SAME_ROWS = 2

function isShown(el: Element) {
  if (closestDeep(el, `[aria-hidden=true], [${HIDDEN}]`)) {
    return false
  }
  return el.checkVisibility({ visibilityProperty: true }) && framesShown(el)
}

function roleOf(el: Element) {
  if (isTag(el, "input") && (el.type === "password" || nativeDate(el))) return "textbox"
  const field = dateFieldRole(el)
  if (field) return field
  const role = getRole(el)
  if (role === "checkbox" && el.getAttribute("role") === "switch") {
    return "switch"
  }
  return role ?? ""
}

function kindOf(role: string) {
  return KINDS[role] ?? role
}

function kindWords(kind: string) {
  return KIND_SYNONYMS[kind] ?? words(kind)
}

function nameOf(el: Element) {
  const name = collapse(computeAccessibleName(el))
  if (name) {
    return name
  }
  const label = el.closest("label")
  if (label) {
    return collapse(label.textContent ?? "")
  }
  return ""
}

function descriptionOf(control: Control) {
  if (control.secret) return ""
  const text = collapse(control.el.getAttribute("aria-description") || computeAccessibleDescription(control.el))
  return text && text !== control.name ? text.slice(0, DESCRIPTION_CAP) : ""
}

function notesOf(el: Element | null) {
  const notes: string[] = []
  const noted = (from: Element | null) => (from ? closestDeep(from, `[${NOTE}]`) : null)
  for (let at = noted(el); at; at = noted(composedParent(at))) {
    if (closestDeep(at, `[${HIDDEN}]`)) continue
    const text = collapse(at.getAttribute(NOTE) ?? "").slice(0, NOTE_CAP)
    if (text) notes.push(text)
  }
  return notes
}

function notesOnScreen() {
  const notes = new Set<string>()
  for (const el of document.querySelectorAll(`[${NOTE}]`)) {
    if (!el.closest(`[${HIDDEN}]`) && el.checkVisibility({ visibilityProperty: true })) {
      const text = collapse(el.getAttribute(NOTE) ?? "").slice(0, NOTE_CAP)
      if (text) notes.add(text)
    }
  }
  return [...notes]
}

function isSecret(el: Element) {
  if (!isTag(el, "input")) {
    return false
  }
  if (el.type === "password") {
    return true
  }
  return SECRET_AUTOCOMPLETE.test(el.autocomplete || el.getAttribute("autocomplete") || "")
}

function isDisabled(el: Element) {
  return (
    el.matches(":disabled") ||
    closestDeep(el, "[aria-disabled=true]") !== null ||
    closestDeep(el, "[inert]") !== null
  )
}

function textOutsideControls(root: Element) {
  if (closestDeep(root, `[${SECRET}], [${HIDDEN}]`)) return ""
  const parts: string[] = []
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        parts.push(child.textContent ?? "")
      } else if (isElement(child)) {
        if (child.getAttribute("aria-hidden") === "true" || child.hasAttribute(HIDDEN) || child.hasAttribute(SECRET)) {
          continue
        }
        if (CONTROL_ROLES.has(roleOf(child))) {
          continue
        }
        walk(child)
      }
    }
  }
  walk(root)
  return collapse(parts.join(" "))
}

function popupOwner(popup: Element) {
  const id = popup.id
  if (id) {
    const controller = document.querySelector(`[aria-controls~="${CSS.escape(id)}"]`)
    if (controller) {
      return controller
    }
  }
  const labelledBy = popup.getAttribute("aria-labelledby")
  if (labelledBy) {
    for (const ref of labelledBy.split(/\s+/)) {
      const label = document.getElementById(ref)
      if (label && label.hasAttribute("aria-haspopup")) {
        return label
      }
    }
  }
  const open = [...document.querySelectorAll("[aria-haspopup][aria-expanded=true]")]
  return open.length === 1 ? open[0] : null
}

function markOf(node: Element, marks: Marks) {
  const confirm = node.getAttribute(CONFIRM)
  if (confirm !== null && marks.confirm === undefined) {
    marks.confirm = confirm.trim().slice(0, CONFIRM_MAX) || CONFIRM_DEFAULT
  }
  if (node.hasAttribute(SECRET)) marks.secret = true
  if (node.hasAttribute(HIDDEN)) marks.hidden = true
}

const HEADINGS = "h1, h2, h3, h4, h5, h6, [role=heading]"

function headingBefore(el: Element) {
  let nearest: Element | null = null
  for (let at: Element | null = el; at && !nearest; at = outerOf(at)) {
    for (const heading of (at.getRootNode() as ParentNode).querySelectorAll(HEADINGS)) {
      if (heading.contains(at) || !(heading.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING)) continue
      if (heading.checkVisibility({ visibilityProperty: true })) nearest = heading
    }
  }
  const level = nearest?.getAttribute("aria-level") ?? nearest?.tagName.match(/^H(\d)$/)?.[1]
  return level === "1" ? null : nearest
}

function context(el: Element) {
  const places: Place[] = []
  const heading = headingBefore(el)
  let titled = false
  const marks: Marks = { secret: false, hidden: false }
  let row: Element | null = null
  let popup: Element | null = null
  let node: Element | null = composedParent(el)
  const seen = new Set<Element>()
  markOf(el, marks)
  while (node && node !== document.body && !seen.has(node)) {
    seen.add(node)
    markOf(node, marks)
    const role = roleOf(node)
    const placeKind = PLACE_KINDS[role]
    if (heading && !titled && node.contains(heading) && node.querySelector(HEADINGS) === heading) {
      titled = true
      const name = collapse(computeAccessibleName(heading))
      if (name) places.unshift({ kind: "section", name, el: node, fromHeading: true })
    }
    if (role === "treeitem") {
      const name = branchName(node)
      if (name) places.unshift({ kind: "tree item", name, el: node })
    }
    if (isFrame(node)) {
      const name = frameName(node)
      if (name) places.unshift({ kind: "frame", name, el: node })
    }
    if (placeKind) {
      const name = collapse(computeAccessibleName(node))
      if (name || placeKind === "dialog" || placeKind === "menu" || placeKind === "list") {
        places.unshift({ kind: placeKind, name, el: node })
      }
      if ((placeKind === "menu" || placeKind === "list") && !popup) {
        popup = node
        const owner = popupOwner(node)
        if (owner) {
          if (!places[0].name) {
            places[0].name = nameOf(owner)
          }
          node = owner
          continue
        }
      }
    }
    if (!row && node.matches(ROW_SELECTOR)) {
      row = node
    }
    node = composedParent(node)
  }
  if (el.matches(ROW_SELECTOR)) {
    row = el
  }
  row ??= repeatedItem(el)
  const titledPlace = places.find((place) => place.fromHeading)
  if (titledPlace && places.some((place) => place !== titledPlace && place.name === titledPlace.name)) {
    places.splice(places.indexOf(titledPlace), 1)
  }
  return { places, row, popup, marks }
}

function sortableHeader(el: Element) {
  if (!el.hasAttribute("aria-sort")) return false
  const text = textOutsideControls(el)
  if (!words(text).length) return false
  return ![...el.querySelectorAll("button, a[href], [role=button], [role=link]")].some((inner) => isShown(inner) && sameWords(nameOf(inner), text))
}

function sortHeader(control: Pick<Control, "el" | "role">) {
  if (control.role === "columnheader") return control.el.hasAttribute("aria-sort") ? control.el : null
  if (control.role !== "button") return null
  const header = control.el.parentElement?.closest("th, [role=columnheader]")
  if (!header?.hasAttribute("aria-sort")) return null
  const inner = [...header.querySelectorAll("button, [role=button]")].filter((item) => isShown(item) && !item.parentElement?.closest("button, [role=button]"))
  return inner.length === 1 && inner[0] === control.el ? header : null
}

function branchName(el: Element) {
  if (el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby") || !el.querySelector("[role=treeitem]")) return nameOf(el)
  return textOutsideControls(el)
}

function twins(el: Element, other: Element) {
  if (other === el || other.getAttribute("role") !== el.getAttribute("role")) return false
  const label = el.getAttribute("aria-label")
  if (label) return other.getAttribute("aria-label") === label
  const text = collapse(el.textContent ?? "")
  return text !== "" && collapse(other.textContent ?? "") === text
}

function sameRow(item: Element, other: Element, el: Element) {
  if (other === item || other.tagName !== item.tagName || other.className !== item.className) return false
  return [...other.querySelectorAll(el.tagName)].some((inner) => inner.getAttribute("role") === el.getAttribute("role"))
}

function repeatedItem(el: Element): Element | null {
  let item: Element = el
  for (let level = 0; level < ITEM_LEVELS; level++) {
    const up = item.parentElement
    if (!up || up === document.body) return null
    if ([...up.querySelectorAll(el.tagName)].some((other) => !item.contains(other) && twins(el, other)) || (item !== el && ROW_BUTTONS.has(roleOf(el)) && [...up.children].filter((other) => sameRow(item, other, el)).length >= SAME_ROWS)) {
      return item !== el && !item.querySelector(HEADINGS) && textOutsideControls(item) ? item : null
    }
    item = up
  }
  return null
}

function readControl(el: HTMLElement, role = roleOf(el)): Control {
  const { places, row, popup, marks } = context(el)
  const kind = kindOf(role)
  const own = role === "columnheader" ? textOutsideControls(el) : role === "treeitem" ? branchName(el) : nameOf(el)
  const inferred = own ? null : INFERS.has(role) ? inferName(el) : role === "button" ? pagerName(el) : null
  return {
    el,
    role,
    kind,
    name: own || inferred?.name || "",
    unnamed: !own,
    ...(inferred ? { nameFrom: inferred.from } : {}),
    row: row ? textOutsideControls(row) : "",
    rowEl: row,
    places,
    popup,
    secret: isSecret(el) || marks.secret,
    disabled: isDisabled(el),
    hidden: marks.hidden,
    ...(marks.confirm !== undefined ? { confirm: marks.confirm } : {}),
  }
}

function openModal() {
  const othersHidden = [...document.body.children].some(
    (child) => child.getAttribute("aria-hidden") === "true" || child.hasAttribute("inert")
  )
  const dialogs = [...document.querySelectorAll("[role=dialog], [role=alertdialog], dialog[open]")].filter(
    (el) =>
      isShown(el) &&
      el.getAttribute("aria-modal") !== "false" &&
      (el.getAttribute("aria-modal") === "true" ||
        el.getAttribute("role") === "alertdialog" ||
        (el instanceof HTMLDialogElement && el.matches(":modal")) ||
        othersHidden)
  )
  return dialogs.at(-1) ?? null
}

function inDateField(el: Element) {
  const group = el.parentElement?.closest("[role=group]")
  return group ? dateFieldRole(group) !== null : false
}

function pickedDate(el: Element) {
  if (!el.hasAttribute("aria-haspopup")) return null
  const text = collapse(el.textContent ?? "")
  if (!text || text === nameOf(el) || !/\d/.test(text)) return null
  const when = parseWhen(text)
  return when && (when.day !== undefined || when.hour !== undefined) ? text : null
}

function readControls(root: Element = document.body) {
  const modal = openModal()
  const scope = modal ?? root
  const controls: Control[] = []
  for (const el of allElements(scope) as HTMLElement[]) {
    const role = roleOf(el)
    if (!CONTROL_ROLES.has(role) && !(role === "columnheader" && sortableHeader(el))) {
      continue
    }
    if (role === "listbox" && el.querySelector("[role=option]")) {
      continue
    }
    if (role === "combobox" && !isTag(el, "input") && el.querySelector("input, textarea")) {
      continue
    }
    if (role === "spinbutton" && inDateField(el)) {
      continue
    }
    if (!isShown(el)) {
      continue
    }
    const control = readControl(el, role)
    if (!control.hidden) controls.push(control)
  }
  for (const pad of signaturePads(scope)) {
    if (!isShown(pad.el)) continue
    const control = readControl(pad.el, "signature")
    if (!control.hidden) controls.push({ ...control, name: pad.name, unnamed: false, confirm: control.confirm ?? SIGNATURE_NOTE })
  }
  for (const picker of filePickers(scope)) {
    const control = readControl(picker.el, "file")
    if (!control.hidden) controls.push({ ...control, name: picker.name, unnamed: false, confirm: control.confirm ?? FILE_NOTE })
  }
  settleTargets(controls)
  return { controls, modal }
}

function nameByRow(controls: Control[]) {
  const groups = new Map<string, Control[]>()
  for (const control of controls) {
    if (control.role !== "checkbox" || !control.unnamed || !control.rowEl || !control.row || control.row === control.name) continue
    if (control.el.closest("thead, th, [role=columnheader]")) continue
    groups.set(control.name, [...(groups.get(control.name) ?? []), control])
  }
  for (const group of groups.values()) {
    if (group.length < 2 || new Set(group.map((control) => control.rowEl)).size < group.length) continue
    for (const control of group) {
      control.name = shortRow(control.row)
      control.nameFrom = "row"
    }
  }
}

function settleTargets(controls: Control[]) {
  nameByRow(controls)
  const groups = new Map<string, Control[]>()
  for (const control of controls) {
    const key = label(control)
    groups.set(key, [...(groups.get(key) ?? []), control])
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const kinds = new Map<string, Control[]>()
    for (const control of group) kinds.set(control.kind, [...(kinds.get(control.kind) ?? []), control])
    for (const kind of kinds.values()) settleRows(kind)
    if (kinds.size < 2) continue
    for (const control of group) control.target = `${targetOf(control)} ${control.kind}`
  }
}

function settleRows(group: Control[]) {
  if (group.length < 2) return
  const rows = new Map<string, Control[]>()
  for (const control of group) rows.set(control.row, [...(rows.get(control.row) ?? []), control])
  for (const same of rows.values()) {
    if (same.length > 1) same.forEach((control, index) => (control.nth = index + 1))
  }
  if (rows.size < 2) return
  for (const control of group) {
    if (!control.row || control.row === control.name) continue
    const short = shortRow(control.row)
    const alone = [...rows.keys()].filter((row) => hasWords(words(row), words(short))).length === 1
    control.target = `${alone ? short : control.row} > ${label(control)}`
  }
}

function shortRow(row: string) {
  if (row.length <= ROW_CAP) return row
  const cut = row.slice(0, ROW_CAP + 1)
  const space = cut.lastIndexOf(" ")
  return `${space > 0 ? cut.slice(0, space) : cut.slice(0, ROW_CAP)}…`
}

function chipsOf(el: HTMLInputElement) {
  const chips: string[] = []
  let inner: Element = el
  for (let up = el.parentElement, level = 0; up && up !== document.body && level < BOX_LEVELS; up = up.parentElement, level++) {
    if ([...up.querySelectorAll(OTHER_FIELDS)].some((other) => other !== el && !other.contains(el))) break
    for (const child of up.children) {
      if (child === inner || child.getAttribute("aria-hidden") === "true" || child.matches(LIVE)) continue
      const text = textOutsideControls(child)
      if (text) chips.push(text)
    }
    inner = up
  }
  return chips
}

function checkedOf(el: Element): boolean | "mixed" | null {
  const aria = el.getAttribute("aria-checked")
  if (aria === "true") return true
  if (aria === "false") return false
  if (aria === "mixed") return "mixed"
  if (isTag(el, "input") && (el.type === "checkbox" || el.type === "radio")) {
    return el.checked
  }
  return null
}

function valueOf(control: Control): Value {
  const { el, role } = control
  if (control.secret) {
    return "[redacted]"
  }
  switch (role) {
    case "checkbox":
    case "switch":
    case "radio":
    case "menuitemcheckbox":
    case "menuitemradio": {
      const checked = checkedOf(el)
      return checked === "mixed" ? "mixed" : checked
    }
    case "tab":
    case "option":
      return el.getAttribute("aria-selected") === "true"
    case "slider":
    case "spinbutton": {
      const text = el.getAttribute("aria-valuetext")
      if (text) return text
      const now = el.getAttribute("aria-valuenow") ?? (el as HTMLInputElement).value
      return now === undefined || now === null || now === "" ? null : Number(now)
    }
    case "gridcell":
    case "cell":
      return collapse(el.textContent ?? "")
    case "datefield":
    case "timefield":
      return dateFieldValue(el)
    case "button":
      return pickedDate(el)
    case "textbox":
    case "searchbox":
      return isTag(el, "input") || isTag(el, "textarea")
        ? el.value
        : collapse(el.textContent ?? "")
    case "combobox":
    case "listbox": {
      if (isTag(el, "select")) {
        return [...el.selectedOptions].map((option) => option.label).join(", ")
      }
      if (isTag(el, "input")) {
        const chips = el.value === "" ? chipsOf(el) : []
        return chips.length ? chips.join(", ") : el.value
      }
      return textOutsideControls(el)
    }
    default:
      return null
  }
}

function stateOf(control: Control) {
  const { el, role } = control
  const parts: string[] = []
  if (role === "tab" && el.getAttribute("aria-selected") === "true") parts.push("selected")
  const expanded = el.getAttribute("aria-expanded")
  if (expanded === "true") parts.push("open")
  if (expanded === "false" && role !== "combobox") parts.push("closed")
  if (el.getAttribute("aria-pressed") === "true") parts.push("pressed")
  const sort = sortHeader(control)?.getAttribute("aria-sort")
  if (sort === "ascending" || sort === "descending") parts.push(`sorted ${sort}`)
  if (control.disabled) parts.push("disabled")
  return parts
}

function placePath(control: Control, { withRow = false } = {}) {
  const names = control.places
    .filter((place) => place.name)
    .map((place) => place.name)
  if (withRow && control.row) {
    names.push(control.row)
  }
  return names
}

function label(control: Control) {
  const path = placePath(control)
  const name = control.name || control.row || control.kind
  return [...path, control.nth ? `${name} ${control.nth}` : name].join(" > ")
}

function targetOf(control: Control) {
  return control.target ?? label(control)
}

function keyOf(control: Control) {
  const { target, row } = control
  return target && row && (target.startsWith(row) || target.startsWith(shortRow(row))) ? target : label(control)
}

function nameWords(control: Control) {
  const own = words(control.name || control.row || control.kind)
  return control.nth ? [...own, String(control.nth)] : own
}

function describe(control: Control) {
  const value = valueOf(control)
  let text = `${control.kind} "${control.name}"`
  if (control.nameFrom) text += ` (name from ${control.nameFrom})`
  if (value !== null && control.role !== "tab" && control.role !== "option") {
    text +=
      typeof value === "boolean"
        ? value
          ? " on"
          : " off"
        : ` = "${value}"`
  }
  const state = stateOf(control)
  if (state.length) text += ` (${state.join(", ")})`
  if (control.options?.length) {
    text += ` options ${control.options.map(quote).join(", ")}${control.moreOptions ? ` and ${control.moreOptions} more` : ""}`
  }
  const description = descriptionOf(control)
  if (description) text += ` described "${description}"`
  if (control.row && control.row !== control.name) text += ` row "${shortRow(control.row)}"`
  const path = placePath(control)
  if (path.length) text += ` in ${path.join(" > ")}`
  if (control.confirm) text += ` (needs a person: ${quote(control.confirm)})`
  const target = targetOf(control)
  if (!control.name || control.nth || control.target) text += `; target ${quote(target)}`
  return text
}

function isAutocomplete(el: Element) {
  const typing =
    isTag(el, "textarea") ||
    (isTag(el, "input") && !["checkbox", "radio", "range", "button", "submit", "reset", "file", "color"].includes(el.type))
  if (!typing) return false
  if (el.getAttribute("role") === "combobox") return true
  if (["list", "both"].includes(el.getAttribute("aria-autocomplete") ?? "")) return true
  return el.parentElement?.closest("[role=combobox]") != null
}

function unreachableParts() {
  return allElements(openModal() ?? document.body)
    .filter((el): el is HTMLIFrameElement => {
      if (!isFrame(el) || frameDocument(el) !== null || !isShown(el)) return false
      const box = el.getBoundingClientRect()
      return box.width > 0 && box.height > 0
    })
    .map((frame) => {
      const name = frameName(frame)
      const origin = frameOrigin(frame)
      return `${name ? `frame ${quote(name)}` : "an untitled frame"}${origin ? ` from ${origin}` : ""}, which the browser keeps apart: no script on this page can read it or act inside it, only a person can`
    })
}

function isMarkedHidden(el: Element) {
  return closestDeep(el, `[${HIDDEN}]`) !== null
}

export { hoverOnlyControls } from "./hover"
export {
  INFERS,
  checkedOf,
  isAutocomplete,
  isDisabled,
  isMarkedHidden,
  CONTROL_ROLES,
  type Control,
  describe,
  descriptionOf,
  isShown,
  keyOf,
  kindWords,
  label,
  nameOf,
  nameWords,
  notesOf,
  notesOnScreen,
  openModal,
  type Place,
  placePath,
  readControl,
  readControls,
  roleOf,
  shortRow,
  sortHeader,
  stateOf,
  targetOf,
  textOutsideControls,
  unreachableParts,
  valueOf,
}
