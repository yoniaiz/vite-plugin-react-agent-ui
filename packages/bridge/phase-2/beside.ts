import { find } from "./finder"
import { isShown, nameOf } from "./reader"
import { hasWords, quote, sameWords, words } from "./text"

const HEADINGS = "h1, h2, h3, h4, h5, h6, [role=heading]"
const OWN = '[data-agent-ui="surfaces"], [data-agent-ui-in-place], [data-agent-ui-surface]'

function boxOf(heading: Element) {
  let box: Element = heading
  for (let node = heading.parentElement; node && node !== document.body; node = node.parentElement) {
    const headings = [...node.querySelectorAll(HEADINGS)].filter((other) => other !== heading && !heading.contains(other))
    if (headings.length > 0) break
    box = node
  }
  return box
}

function besideElement(text: string): Element {
  const wanted = words(text)
  if (!wanted.length) throw new Error('beside needs the words of a heading or control on screen, like { beside: "Revenue by month" }')
  const headings = [...document.querySelectorAll(HEADINGS)].filter((heading) => !heading.closest(OWN) && isShown(heading))
  const exact = headings.filter((heading) => sameWords(heading.textContent ?? "", text))
  const loose = exact.length ? exact : headings.filter((heading) => hasWords(words(heading.textContent ?? ""), wanted))
  if (loose.length === 1) return boxOf(loose[0])

  const { found } = find(text)
  if (found.kind === "one" && !found.control.el.closest(OWN)) return found.control.el
  const several = loose.length > 1 ? loose.map((heading) => quote(nameOf(heading))) : found.kind === "many" ? found.candidates.map((control) => quote(control.name)) : []
  if (several.length) throw new Error(`beside ${quote(text)} fits several things: ${several.slice(0, 6).join(", ")}; use more of their words`)
  throw new Error(`beside ${quote(text)}: nothing on screen has these words; use a heading's text or a control's target that see_screen shows`)
}

export { besideElement }
