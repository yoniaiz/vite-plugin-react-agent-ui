const XHTML = "http://www.w3.org/1999/xhtml"
const SHOWN = { visibilityProperty: true }

function isElement(node: unknown): node is Element {
  return typeof node === "object" && node !== null && (node as Node).nodeType === Node.ELEMENT_NODE
}

function isHTML(node: unknown): node is HTMLElement {
  return isElement(node) && node.namespaceURI === XHTML
}

function isTag<K extends keyof HTMLElementTagNameMap>(node: unknown, tag: K): node is HTMLElementTagNameMap[K] {
  return isHTML(node) && node.localName === tag
}

function isFrame(el: Element): el is HTMLIFrameElement {
  return isHTML(el) && (el.localName === "iframe" || el.localName === "frame")
}

function frameDocument(el: Element): Document | null {
  if (!isFrame(el)) return null
  try {
    return el.contentDocument
  } catch {
    return null
  }
}

function outerOf(node: Node): Element | null {
  const root = node.getRootNode()
  if (root.nodeType === Node.DOCUMENT_FRAGMENT_NODE) return (root as ShadowRoot).host ?? null
  if (root.nodeType === Node.DOCUMENT_NODE && root !== document) return (root as Document).defaultView?.frameElement ?? null
  return null
}

function composedParent(el: Element): Element | null {
  return el.parentElement ?? outerOf(el)
}

function closestDeep(el: Element, selector: string): Element | null {
  for (let at: Element | null = el; at; at = outerOf(at)) {
    const hit = at.closest(selector)
    if (hit) return hit
  }
  return null
}

function framesShown(el: Element) {
  for (let at = outerOf(el); at; at = outerOf(at)) {
    if (isFrame(at) && !at.checkVisibility(SHOWN)) return false
  }
  return true
}

function allElements(root: ParentNode): Element[] {
  const all: Element[] = []
  const add = (from: ParentNode) => {
    for (const el of from.querySelectorAll("*")) {
      all.push(el)
      if (el.shadowRoot) add(el.shadowRoot)
      const inner = frameDocument(el)?.body
      if (inner) add(inner)
    }
  }
  add(root)
  return all
}

function activeDeep(): Element | null {
  let active = document.activeElement
  for (;;) {
    const inner = active?.shadowRoot?.activeElement ?? (active ? frameDocument(active)?.activeElement : null)
    if (!inner || inner === inner.ownerDocument.body) return active
    active = inner
  }
}

function hitAt(el: Element, x: number, y: number) {
  const root = el.getRootNode() as Document | ShadowRoot
  return typeof root.elementFromPoint === "function" ? root.elementFromPoint(x, y) : document.elementFromPoint(x, y)
}

function frameOrigin(el: HTMLIFrameElement) {
  try {
    const origin = new URL(el.src).origin
    return origin === "null" || origin === location.origin ? "" : origin
  } catch {
    return ""
  }
}

function frameName(el: HTMLIFrameElement) {
  return (el.title || el.getAttribute("aria-label") || el.name || frameDocument(el)?.title || "").trim()
}

export { activeDeep, allElements, closestDeep, composedParent, frameDocument, frameName, frameOrigin, framesShown, hitAt, isElement, isFrame, isHTML, isTag, outerOf }
