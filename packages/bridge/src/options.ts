import { collapse } from "./text"
import { isTag } from "./dom"

type Listed = { names: string[]; total: number }

const OPTION = "[role=option]"
const LISTBOX = "[role=listbox]"

function idsIn(el: Element, attribute: string) {
  return (el.getAttribute(attribute) ?? "").split(/\s+/).filter(Boolean)
}

function labelIds(el: Element) {
  const labels = "labels" in el ? [...((el as HTMLInputElement).labels ?? [])] : []
  return [...idsIn(el, "aria-labelledby"), ...labels.map((label) => label.id).filter(Boolean), ...(el.id ? [el.id] : [])]
}

function listboxOf(el: Element): Element | null {
  for (const id of [...idsIn(el, "aria-controls"), ...idsIn(el, "aria-owns")]) {
    const popup = document.getElementById(id)
    const list = popup?.matches(LISTBOX) ? popup : popup?.querySelector(LISTBOX)
    if (list) return list
  }
  const ids = new Set(labelIds(el))
  if (!ids.size) return null
  return (
    [...document.querySelectorAll(LISTBOX)].find(
      (list) => !list.contains(el) && !el.contains(list) && idsIn(list, "aria-labelledby").some((id) => ids.has(id))
    ) ?? null
  )
}

function optionText(option: Element) {
  return collapse(option.getAttribute("aria-label") || option.textContent || "")
}

function setSize(options: Element[]) {
  const sizes = options.map((option) => Number(option.getAttribute("aria-setsize"))).filter((size) => size > 0)
  return sizes.length ? Math.max(...sizes) : 0
}

function counted(options: Element[]): Listed {
  const names = options.map(optionText).filter(Boolean)
  return { names, total: Math.max(names.length, setSize(options)) }
}

function listedOptions(el: Element): Listed | null {
  if (isTag(el, "select")) {
    const names = [...el.options].map((option) => collapse(option.label))
    return { names, total: names.length }
  }
  const list = el.matches(LISTBOX) && el.querySelector(OPTION) ? el : listboxOf(el)
  if (!list || !list.querySelector(OPTION)) return null
  return counted([...list.querySelectorAll(OPTION)])
}

export { counted, type Listed, listboxOf, listedOptions, optionText }
