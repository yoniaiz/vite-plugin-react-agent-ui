import { appPath, currentScreens } from "@agent-ui/bridge/app"
import type { Control } from "@agent-ui/bridge/reader"
import { KIND_LABELS, type Readiness, type ReadinessEntry, type ReadinessFacts, type ReadinessKind, type ReadinessReport, type ScreenFacts } from "./readiness-types.ts"

const QUIET_MS = 1500
const NEAR_MAX = 60
const SNIPPET_MAX = 100
const OWN_UI = "[data-agent-ui]"
const CONTAINERS = "td, th, li, dd, dt, p, tr, [role=cell], [role=gridcell], [role=listitem], [role=row]"
const CARRIES_NAME = "button, a[href], input, select, textarea, label, [role]:not([role=presentation]):not([role=none]), [aria-label], [aria-labelledby], [title]"
const CONTAINER_DEPTH = 3
const INTERACTIVE = "button, a[href], input, select, textarea, [role=button], [role=link], [role=checkbox], [role=switch], [role=slider], [role=spinbutton]"
const INSTANCE = Symbol.for("agent-ui.readiness")
const DIALOGS = "[role=dialog], [role=alertdialog], dialog[open]"

const nameFix = (name: string) => `add aria-label="${name}" (on the component that renders it, if a library draws the element)`
const fieldFix = (name: string) => `add aria-label="${name}", or a <label htmlFor> that points at the field`
const linkFix = (name: string) => `give the link text, or aria-label="${name}"`
const HOVER_FIX =
  "hide it with opacity: 0 (or show it on :focus-within too) instead of display: none or visibility: hidden, so keyboard users and agents can reach it"
const SIGNATURE_FIX = "none needed: an agent's step on it fails and asks the person to sign; to change what it says, add data-agent-confirm with your words"
const iconFix = (summary: string) =>
  `add role="img" and aria-label="…" that says what the icons mean (${summary}) to the element that holds them, or text beside them`

function visibleText(element: Element): string {
  let text = ""
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) text += node.textContent ?? ""
    else if (node instanceof Element && node.getAttribute("aria-hidden") !== "true") node.childNodes.forEach(walk)
  }
  walk(element)
  return text.replace(/\s+/g, " ").trim()
}

function isHiddenIcon(node: Element) {
  if (node.closest(OWN_UI) || node.closest(INTERACTIVE) || !node.closest("[aria-hidden=true]")) return false
  const box = node.getBoundingClientRect()
  return box.width > 0 && box.height > 0
}

function iconLosesMeaning(node: Element) {
  let current = node.parentElement
  for (let depth = 0; current && current !== document.body; depth++, current = current.parentElement) {
    if (current.getAttribute("aria-hidden") === "true") continue
    if (current.matches(CARRIES_NAME) || current.querySelector(INTERACTIVE) || visibleText(current)) return false
    if (current.matches(CONTAINERS) || depth >= CONTAINER_DEPTH) return true
  }
  return false
}

function words(raw: string) {
  const text = raw
    .replace(/Icon$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim()
  return text ? text[0]!.toUpperCase() + text.slice(1).toLowerCase() : ""
}

function iconNames(element: Element): string[] {
  const names: string[] = []
  const icons = element.matches("svg") ? [element] : [...element.querySelectorAll("svg")]
  for (const icon of icons) {
    const testId = icon.getAttribute("data-testid")
    const lucide = [...icon.classList].find((name) => name.startsWith("lucide-"))
    const name = testId ? words(testId) : lucide ? words(lucide.slice("lucide-".length)) : ""
    if (name) names.push(name)
  }
  return names
}

function iconHolder(icon: Element): Element {
  let holder: Element = icon
  while (holder.parentElement && holder.closest("[aria-hidden=true]")) holder = holder.parentElement
  return holder
}

function iconSummary(holder: Element) {
  const names = iconNames(holder)
  if (!names.length) return "the icons have no names either"
  const counts = new Map<string, number>()
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
  return `they are ${[...counts].map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(", ")}`
}

function dialogName(dialog: Element) {
  const labelledBy = dialog.getAttribute("aria-labelledby")
  const label =
    dialog.getAttribute("aria-label") ??
    (labelledBy ? document.getElementById(labelledBy)?.textContent : null) ??
    dialog.querySelector("h1, h2, h3, h4")?.textContent
  return `dialog "${label?.trim() || "untitled"}"`
}

function suggestedName(control: Control): string {
  const { el } = control
  const title = el.getAttribute("title") ?? el.getAttribute("placeholder") ?? el.getAttribute("name")
  if (title) return words(title)
  const icons = iconNames(el)
  if (icons.length) return [...new Set(icons)].join(" ")
  return control.nameFrom === "row" ? "…" : control.name || "…"
}

function gap(control: Control, fields: ReadonlySet<string>): { kind: ReadinessKind; fix: string } {
  const name = suggestedName(control)
  if (fields.has(control.role)) return { kind: "unlabelled-field", fix: fieldFix(name) }
  return { kind: "no-name", fix: control.role === "link" ? linkFix(name) : nameFix(name) }
}

function snippet(element: Element) {
  const attrs = ["id", "type", "name", "role", "aria-label", "data-testid"]
    .map((name) => (element.hasAttribute(name) ? ` ${name}="${element.getAttribute(name)}"` : ""))
    .join("")
  const classes = [...element.classList].slice(0, 2).join(" ")
  const text = `<${element.tagName.toLowerCase()}${attrs}${classes ? ` class="${classes}"` : ""}>`
  return text.length > SNIPPET_MAX ? `${text.slice(0, SNIPPET_MAX - 1)}…` : text
}

function near(element: Element): string | undefined {
  const row = element.closest("tr, [role=row], li")
  const holder = element.closest("section, form, [role=dialog], [role=region], main")
  const text = (row && visibleText(row)) || holder?.querySelector("h1, h2, h3, h4, legend")?.textContent?.trim() || ""
  return text ? (text.length > NEAR_MAX ? `${text.slice(0, NEAR_MAX - 1)}…` : text) : undefined
}

function controlKind(element: Element): string {
  const role = element.getAttribute("role")
  if (role) return role
  const tag = element.tagName.toLowerCase()
  if (tag === "a") return "link"
  if (tag === "select") return "select"
  if (tag === "textarea") return "textbox"
  if (tag !== "input") return tag
  const type = (element as HTMLInputElement).type
  return type === "checkbox" || type === "radio" ? type : type === "range" ? "slider" : type === "button" || type === "submit" ? "button" : "textbox"
}

function createReadiness(start: ReadinessFacts, send?: (report: ReadinessReport) => void): Readiness {
  const scope = globalThis as { [INSTANCE]?: Readiness }
  const existing = scope[INSTANCE]
  if (existing) {
    existing.update(start)
    return existing
  }
  const instance = startReadiness(start, send)
  scope[INSTANCE] = instance
  return instance
}

function startReadiness(start: ReadinessFacts, send?: (report: ReadinessReport) => void): Readiness {
  let facts = start
  let timer: ReturnType<typeof setTimeout> | undefined
  let queue: Promise<unknown> = Promise.resolve()
  let pending = 0
  const printed = new Set<string>()
  const done = new Map<string, ReadinessReport>()

  const here = () => appPath(facts)

  const located = (screens: ScreenFacts[], element: Element) => {
    const kind = controlKind(element)
    const candidates = screens.flatMap((screen) => screen.unlabelled.filter((control) => control.kind === kind))
    if (candidates.length === 1) return candidates[0]!.at
    return screens[0]?.component
  }

  async function check(dialog?: Element): Promise<ReadinessReport> {
    const screens = currentScreens(facts)
    const screenKey = screens[0]?.path ?? here()
    const key = dialog ? `${screenKey} > ${dialogName(dialog)}` : screenKey
    const scope = dialog ?? document.body
    const entries: ReadinessEntry[] = []
    const entry = (kind: ReadinessKind, element: Element, fix: string, at: string | undefined): ReadinessEntry => {
      const nearText = near(element)
      return { kind, element: snippet(element), ...(nearText ? { near: nearText } : {}), ...(at ? { at } : {}), fix }
    }
    const { INFERS, hoverOnlyControls, readControls } = await import("@agent-ui/bridge/reader")
    const signatures: Element[] = []
    for (const control of readControls(scope).controls) {
      if (control.role === "signature" && !control.el.closest(OWN_UI)) signatures.push(control.el)
      if (!control.unnamed || control.el.closest(OWN_UI)) continue
      const { kind, fix } = gap(control, INFERS)
      entries.push(entry(kind, control.el, fix, located(screens, control.el)))
    }
    for (const el of hoverOnlyControls(scope)) {
      if (el.closest(OWN_UI)) continue
      entries.push(entry("hover-only", el, HOVER_FIX, screens[0]?.component))
    }
    const holders = new Map<Element, ReadinessEntry>()
    for (const icon of scope.querySelectorAll("svg")) {
      if (!isHiddenIcon(icon) || !iconLosesMeaning(icon)) continue
      const holder = iconHolder(icon)
      const grouped = holders.get(holder)
      if (grouped) {
        grouped.count = (grouped.count ?? 1) + 1
        continue
      }
      const found = entry("hidden-icon", holder, iconFix(iconSummary(holder)), screens[0]?.component)
      holders.set(holder, found)
      entries.push(found)
    }
    for (const el of signatures) entries.push(entry("signature", el, SIGNATURE_FIX, screens[0]?.component))
    const report: ReadinessReport = { screen: key, url: location.href, checkedAt: new Date().toISOString(), entries }
    done.set(key, report)
    return report
  }

  function print(report: ReadinessReport) {
    if (!report.entries.length) return
    const byKind = new Map<ReadinessKind, ReadinessEntry[]>()
    for (const entry of report.entries) byKind.set(entry.kind, [...(byKind.get(entry.kind) ?? []), entry])
    console.groupCollapsed(
      `[agent-ui] agent readiness on ${report.screen}: ${report.entries.length} ${report.entries.length === 1 ? "gap" : "gaps"} that agents and screen-reader users can't get past`
    )
    for (const [kind, entries] of byKind) {
      console.log(`${KIND_LABELS[kind]} (${entries.length})`)
      for (const entry of entries) {
        const times = entry.count ? ` ×${entry.count}` : ""
        const where = entry.at ? ` (${entry.at})` : ""
        const by = entry.near ? ` near "${entry.near}"` : ""
        console.log(`  ${entry.element}${times}${by}${where}\n    fix: ${entry.fix}`)
      }
    }
    console.log("Turn this off with agentUI({ readiness: false }).")
    console.groupEnd()
  }

  const report = (dialog?: Element) => {
    pending++
    const next = queue.then(() => check(dialog)).finally(() => pending--)
    queue = next.catch(() => {})
    return next
  }

  async function settled() {
    if (pending) {
      schedule()
      return
    }
    const key = currentScreens(facts)[0]?.path ?? here()
    const targets: { key: string; dialog?: Element }[] = [{ key }]
    for (const dialog of document.querySelectorAll(DIALOGS)) {
      if (dialog.closest(OWN_UI) || !dialog.getClientRects().length) continue
      targets.push({ key: `${key} > ${dialogName(dialog)}`, dialog })
    }
    for (const target of targets) {
      if (printed.has(target.key)) continue
      printed.add(target.key)
      const result = await report(target.dialog)
      print(result)
      send?.(result)
    }
  }

  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void settled(), QUIET_MS)
  }

  new MutationObserver(schedule).observe(document, { subtree: true, childList: true })
  addEventListener("popstate", schedule)
  addEventListener("hashchange", schedule)
  schedule()

  return {
    report,
    reports: () => [...done.values()],
    update(next) {
      facts = next
      printed.clear()
      schedule()
    },
  }
}

export { createReadiness }
