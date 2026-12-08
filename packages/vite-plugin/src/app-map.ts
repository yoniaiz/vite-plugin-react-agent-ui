import type { AppMap, Control, Screen } from "@agent-ui/code-reader"
import type { AppMapData, MapControl, MapScreen } from "@agent-ui/types"

const HASH_BASE = "#"

function controlFor(control: Control): MapControl {
  const label = control.label ?? control.translation?.fallback
  const expression =
    label === undefined
      ? (control.labelExpression ?? (control.translation ? `${control.translation.fn}(${JSON.stringify(control.translation.key ?? "")})` : undefined))
      : undefined
  return {
    kind: control.kind,
    ...(label !== undefined ? { label } : {}),
    ...(expression !== undefined ? { expression } : {}),
    ...(control.section ? { section: control.section } : {}),
    ...(control.options?.length ? { options: control.options } : {}),
  }
}

function screenFor(screen: Screen): MapScreen {
  const controls = screen.controls.map(controlFor)
  const headings = [...new Set(screen.headings.map((heading) => heading.text ?? heading.translation?.fallback).filter((text): text is string => Boolean(text)))]
  const named = new Set([...headings, ...controls.map((control) => control.label)])
  const texts = [...new Set(screen.texts.map((item) => item.text))].filter((text) => !named.has(text) && /\p{L}{2}/u.test(text))
  const links = new Map<string, { to: string; text?: string }>()
  for (const link of screen.links) {
    const to = link.target ?? link.to
    links.set(`${to}\n${link.text ?? ""}`, { to, ...(link.text ? { text: link.text } : {}) })
  }
  const from = new Map<string, { screen: string; text?: string }>()
  for (const link of screen.reach.links) {
    from.set(`${link.from}\n${link.text ?? ""}`, { screen: link.from, ...(link.text ? { text: link.text } : {}) })
  }
  const translated = screen.unseen.translated.length
  const dynamic = screen.unseen.dynamic.length
  return {
    id: screen.id,
    path: screen.path,
    ...(screen.params.length ? { params: screen.params.map((param) => param.name) } : {}),
    ...(screen.parent ? { parent: screen.parent } : {}),
    ...(screen.layout ? { layout: true } : {}),
    ...(screen.index ? { index: true } : {}),
    ...(screen.lazy ? { lazy: true } : {}),
    ...(screen.component ? { component: screen.component.name } : {}),
    headings,
    texts,
    controls,
    links: [...links.values()],
    from: [...from.values()],
    ...(translated || dynamic ? { unseen: { translated, dynamic } } : {}),
  }
}

function pageMap(map: AppMap, base: string): AppMapData {
  return {
    note: map.note,
    routers: map.routers,
    base: map.hash ? HASH_BASE : base,
    screens: map.screens.map(screenFor),
    unseen: { routes: map.unseen.routes.length, translated: map.unseen.translated, dynamic: map.unseen.dynamic },
  }
}

function emptyMap(base: string, reason: string): AppMapData {
  return { note: `The app map could not be read: ${reason}`, routers: [], base, screens: [], unseen: { routes: 0, translated: 0, dynamic: 0 } }
}

export { emptyMap, pageMap }
