import type { MarkedSurface, ViewHost, ViewPowers } from "@agent-ui/types"

type RenderSource = {
  hooks: string[]
  inPlace?: boolean
  surfaces?(): MarkedSurface[]
  kept?(): boolean
  load(powers: ViewPowers | null): Promise<ViewHost>
}

const SURFACES_SHOWN = 20
const HIDDEN = "[data-agent-hidden]"

let source: RenderSource | null = null
let powers: ViewPowers | null = null

function setViewPowers(next: ViewPowers | null) {
  powers = next
}
let loading: Promise<ViewHost> | null = null

function setRenderSource(next: RenderSource | null) {
  source = next
  loading = null
}

function hasRender() {
  return source !== null
}

function inPlace() {
  return source?.inPlace === true
}

function renderHooks() {
  return source?.hooks ?? []
}

function hasKeptViews() {
  try {
    return source?.kept?.() === true
  } catch {
    return false
  }
}

function surfaceLines(): string[] {
  const marked = (source?.surfaces?.() ?? []).filter((surface) => !surface.element.closest(HIDDEN))
  if (!marked.length) return []
  const names = new Set<string>()
  const lines = ['"panel": the side panel over the right edge of the page (the default)']
  for (const { name, element } of marked) {
    if (names.has(name)) continue
    names.add(name)
    const { width, height } = element.getBoundingClientRect()
    lines.push(`${JSON.stringify(name)}: in the page, ${Math.round(width)} × ${Math.round(height)} px`)
  }
  if (lines.length - 1 > SURFACES_SHOWN) return [...lines.slice(0, SURFACES_SHOWN + 1), `${lines.length - 1 - SURFACES_SHOWN} more surfaces in the page`]
  return lines
}

function loadRenderHost(): Promise<ViewHost> {
  const current = source
  if (!current) return Promise.reject(new Error("this page has no place to render into"))
  loading ??= current.load(powers).catch((error) => {
    loading = null
    throw error
  })
  return loading
}

export { hasKeptViews, hasRender, inPlace, loadRenderHost, renderHooks, setRenderSource, setViewPowers, surfaceLines, type RenderSource }
