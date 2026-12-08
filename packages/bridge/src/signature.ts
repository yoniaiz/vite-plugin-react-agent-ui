const SIGNATURE_LEVELS = 4
const COMPONENT_LEVELS = 12
const TEXT_CAP = 200
const NAME_CAP = 40
const SIGN_CODE = /signature|sig[-_]?(canvas|pad)/i
const SIGN_TEXT = /\bsignature\b|\bsign (here|below|above|in the box)\b/i
const SIGNATURE_NOTE = "Signing is the person's own act."

function componentNames(el: Element) {
  const key = Object.keys(el).find((name) => name.startsWith("__reactFiber$"))
  const names: string[] = []
  let fiber = key ? (el as unknown as Record<string, { type?: unknown; return?: unknown } | undefined>)[key] : undefined
  for (let level = 0; fiber && level < COMPONENT_LEVELS; level++) {
    const type = fiber.type as { displayName?: string; name?: string } | string | undefined
    if (type && typeof type !== "string") names.push(type.displayName ?? type.name ?? "")
    fiber = fiber.return as typeof fiber
  }
  return names
}

function codeWords(el: Element) {
  return [el.id, typeof el.className === "string" ? el.className : "", el.getAttribute("aria-label") ?? "", el.getAttribute("title") ?? "", el.getAttribute("data-testid") ?? ""].join(" ")
}

function ownText(el: Element) {
  const parts: string[] = []
  for (const child of el.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) parts.push(child.textContent ?? "")
    else if (child instanceof HTMLElement && !child.matches("canvas, input, select, textarea, button")) parts.push(child.innerText ?? "")
  }
  return parts.join(" ").replace(/\s+/g, " ").trim().slice(0, TEXT_CAP)
}

function signatureName(canvas: HTMLCanvasElement): string | null {
  if (SIGN_CODE.test(codeWords(canvas))) return canvas.getAttribute("aria-label") || "Signature"
  let near: string | null = null
  for (let up = canvas.parentElement, level = 0; up && up !== document.body && level < SIGNATURE_LEVELS; up = up.parentElement, level++) {
    const text = ownText(up)
    if (SIGN_TEXT.test(text)) return text.slice(0, NAME_CAP)
    if (SIGN_CODE.test(codeWords(up))) near ??= up.getAttribute("aria-label") || text.slice(0, NAME_CAP) || "Signature"
  }
  if (near) return near
  return componentNames(canvas).some((name) => SIGN_CODE.test(name)) ? "Signature" : null
}

function signaturePads(scope: Element = document.body) {
  const pads: { el: HTMLCanvasElement; name: string }[] = []
  for (const canvas of scope.querySelectorAll("canvas")) {
    if (canvas.closest("[data-agent-ui]")) continue
    const name = signatureName(canvas)
    if (name) pads.push({ el: canvas, name })
  }
  return pads
}

export { SIGNATURE_NOTE, signaturePads }
