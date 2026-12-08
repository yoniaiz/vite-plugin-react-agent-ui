import { isShown, nameOf, textOutsideControls } from "./reader"
import { collapse } from "./text"

const HOLDER_LEVELS = 4
const SEEN_PX = 2
const NAME_CAP = 60
const FALLBACK_NAME = "Choose file"
const OTHER_CONTROLS = "button, a[href], input, select, textarea, [role=button], [role=link], [contenteditable=true]"
const FILE_NOTE = "Choosing a file opens the system's file picker, which a page can't do for you."

function inSight(input: HTMLInputElement) {
  if (!isShown(input) || getComputedStyle(input).opacity === "0") return false
  const box = input.getBoundingClientRect()
  return box.width >= SEEN_PX && box.height >= SEEN_PX
}

function picker(input: HTMLInputElement): { el: HTMLElement; name: string } | null {
  const own = nameOf(input)
  if (own && inSight(input)) return { el: input, name: own }
  for (let up = input.parentElement, level = 0; up && up !== document.body && level < HOLDER_LEVELS; up = up.parentElement, level++) {
    if ([...up.querySelectorAll(OTHER_CONTROLS)].some((el) => el !== input)) break
    const text = collapse(textOutsideControls(up))
    if (text && isShown(up)) return { el: up, name: text.slice(0, NAME_CAP) }
  }
  return isShown(input) ? { el: input, name: own || FALLBACK_NAME } : null
}

function filePickers(scope: Element = document.body) {
  const pickers: { el: HTMLElement; name: string }[] = []
  const seen = new Set<Element>()
  for (const input of scope.querySelectorAll<HTMLInputElement>("input[type=file]")) {
    if (input.closest("[data-agent-ui]")) continue
    const found = picker(input)
    if (!found || seen.has(found.el)) continue
    seen.add(found.el)
    pickers.push(found)
  }
  return pickers
}

async function watchingFilePickers<T>(work: () => Promise<T>): Promise<{ result: T; opened: boolean }> {
  const proto = HTMLInputElement.prototype
  const { click, showPicker } = proto
  let opened = false
  proto.click = function (this: HTMLInputElement) {
    if (this.type === "file") opened = true
    else click.call(this)
  }
  proto.showPicker = function (this: HTMLInputElement) {
    if (this.type === "file") opened = true
    else showPicker.call(this)
  }
  try {
    return { result: await work(), opened }
  } finally {
    proto.click = click
    proto.showPicker = showPicker
  }
}

export { FILE_NOTE, filePickers, watchingFilePickers }
