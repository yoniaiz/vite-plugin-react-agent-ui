import { isShown, nameOf, readControl, textOutsideControls } from "./reader"
import { collapse, quote } from "./text"

const HINT_BLOCKS = "p, li, dd, dt, td, th, label, button, a, [role=menuitem], [role=option], [role=button], div"
const FACTS_SHOWN = 6
const HINT_CAP = 100

function capped(text: string) {
  return text.length > HINT_CAP ? `${text.slice(0, HINT_CAP - 1)}…` : text
}

function outside(el: Element) {
  return el.closest("[data-agent-ui]") !== null || !isShown(el)
}

function keyFacts(): string[] {
  const facts: string[] = []
  const blocks = new Map<Element, string[]>()
  for (const kbd of document.querySelectorAll("kbd")) {
    if (kbd.parentElement?.closest("kbd") || outside(kbd)) continue
    const block = kbd.parentElement?.closest(HINT_BLOCKS) ?? kbd.parentElement
    if (!block) continue
    blocks.set(block, [...(blocks.get(block) ?? []), collapse(kbd.textContent ?? "")])
  }
  for (const [block, keys] of blocks) {
    const shown = keys.filter(Boolean).join(" ")
    if (!shown) continue
    const around = capped(collapse(textOutsideControls(block) || block.textContent || ""))
    facts.push(around && around !== shown ? `the keys ${quote(shown)} are shown in ${quote(around)}` : `the keys ${quote(shown)} are shown`)
  }
  for (const el of document.querySelectorAll("[aria-keyshortcuts]")) {
    if (outside(el)) continue
    const shortcut = collapse(el.getAttribute("aria-keyshortcuts") ?? "")
    if (!shortcut) continue
    const control = el instanceof HTMLElement ? readControl(el) : null
    const name = control?.name || nameOf(el)
    facts.push(`${control?.kind || "element"}${name ? ` ${quote(name)}` : ""} has the shortcut ${quote(shortcut)}`)
  }
  return facts.slice(0, FACTS_SHOWN)
}

export { keyFacts }
