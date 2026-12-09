import type { AppMapData, MapControl, MapScreen, SeeAppResult } from "@agent-ui/types"
import { loadMap } from "./map-source"
import { hasWords, quote, words } from "./text"

type Hit = { screen: MapScreen; what: string }

type Place = { path: string; screen?: MapScreen }

type Routed = { id: string; path: string; parent?: string; layout?: boolean }

type Routes<S extends Routed> = { base?: string; screens: readonly S[] }

type Section = { prefix: string; head?: MapScreen; under: MapScreen[] }

const KIND_CAP = 8
const FOUND_CAP = 10
const HITS_PER_SCREEN = 6
const TEXT_CAP = 15
const HINT_SCREENS = 3
const OVERVIEW_BUDGET = 8_000
const SECTION_DEPTH_CAP = 4
const SCREEN_LIST_BUDGET = 1_500
const NO_MAP = "There is no app map on this page: it was not built with the agent UI plugin."
const NOTE =
  "This map is read from the app's code, so it is approximate: labels that come from translations or from data are not listed by name, and the screen itself is the truth once you are there. Search it with text, or ask for one screen. In run, go(path) moves to a screen through the app's own router."

function nameWords(name: string | undefined) {
  return name ? words(name.replace(/([a-z\d])([A-Z])/g, "$1 $2")) : []
}

function pathWords(path: string) {
  return words(path.replace(/\{-?\$[\w-]+\}|[:$][\w-]+\??|\*/g, " "))
}

function paramCount(path: string) {
  return (path.match(/\{-?\$[\w-]+\}|[:$][\w-]*|\*/g) ?? []).length
}

function labelOf(control: MapControl) {
  return control.label ?? (control.expression ? `{${control.expression}}` : "")
}

function controlText(control: MapControl) {
  const label = labelOf(control)
  const shown = control.label ? quote(label) : label ? `${label} (from data)` : "(no label)"
  return `${control.kind} ${shown}${control.options?.length ? ` (options ${control.options.join(", ")})` : ""}`
}

function displayName(screen: MapScreen) {
  return screen.component ?? (screen.path.split("/").filter(Boolean).at(-1) || "root")
}

function byId<S extends Routed>(map: Routes<S>) {
  return new Map(map.screens.map((screen) => [screen.id, screen]))
}

function ancestors<S extends Routed>(map: Routes<S>, screen: S) {
  const screens = byId(map)
  const chain: S[] = []
  let next = screen.parent ? screens.get(screen.parent) : undefined
  while (next && !chain.includes(next)) {
    chain.push(next)
    next = next.parent ? screens.get(next.parent) : undefined
  }
  return chain
}

function screenWords(screen: MapScreen) {
  return [
    ...pathWords(screen.path),
    ...nameWords(screen.component),
    ...screen.from.flatMap((link) => words(link.text ?? "")),
  ]
}

function goCall(screen: MapScreen) {
  if (!screen.params?.length) return `go(${quote(screen.path)})`
  return `go(${quote(screen.path)}, { ${screen.params.map((param) => `${param}: "…"`).join(", ")} })`
}

function patternRegex(pattern: string) {
  const parts = pattern
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      if (/^:[\w-]+\?$/.test(segment) || /^\{-\$[\w-]+\}$/.test(segment)) return "(?:/[^/]+)?"
      if (/^[:$][\w-]+$/.test(segment)) return "/[^/]+"
      if (segment === "*" || segment === "$") return "(?:/.*)?"
      return `/${segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`
    })
  return new RegExp(`^${parts.join("")}/?$`, "i")
}

function screensAt<S extends Routed>(map: Routes<S>, path: string) {
  const bare = path.replace(/[?#].*$/, "") || "/"
  return map.screens
    .filter((screen) => !screen.layout && patternRegex(screen.path).test(bare))
    .sort((a, b) => Number(b.path === bare) - Number(a.path === bare) || paramCount(a.path) - paramCount(b.path))
}

function appPath(map: { base?: string } | null, at: { pathname: string; hash: string } = location) {
  const base = (map?.base ?? "/").replace(/\/$/, "")
  if (base.startsWith("#")) return at.hash.slice(base.length).replace(/\?.*$/, "") || "/"
  return base && at.pathname.startsWith(base) ? at.pathname.slice(base.length) || "/" : at.pathname
}

function currentScreens<S extends Routed>(map: Routes<S>) {
  const [here] = screensAt(map, appPath(map))
  return here ? [here, ...ancestors(map, here)] : []
}

function fillParams(path: string, params: unknown): string {
  if (params === undefined || params === null) return path
  if (typeof params !== "object" || Array.isArray(params)) {
    throw new Error(`go takes its params as an object, like go("/invoices/:id", { id: "1009" })`)
  }
  if (!path.startsWith("/")) throw new Error(`params go with a path, like go("/invoices/:id", { id: "1009" })`)
  const values = params as Record<string, unknown>
  const given = (name: string) => (values[name] === undefined || values[name] === null ? null : String(values[name]))
  return (
    path
      .split("/")
      .map((segment) => {
        const optional = segment.match(/^:([\w-]+)\?$/) ?? segment.match(/^\{-\$([\w-]+)\}$/)
        if (optional) return given(optional[1]) === null ? null : encodeURIComponent(given(optional[1])!)
        const required = segment.match(/^[:$]([\w-]+)$/)
        if (required) return given(required[1]) === null ? segment : encodeURIComponent(given(required[1])!)
        if (segment === "*" || segment === "$") return given("*") ?? given("_splat") ?? given("splat")
        return segment
      })
      .filter((segment) => segment !== null)
      .join("/") || "/"
  )
}

function unfilled(path: string) {
  return path
    .split("/")
    .map((segment) => segment.match(/^[:$]([\w-]+)$/)?.[1])
    .filter((name): name is string => Boolean(name))
}

function queryWords(map: AppMapData, text: string) {
  const known = new Set<string>()
  for (const screen of map.screens) {
    for (const word of screenWords(screen)) known.add(word)
    for (const control of screen.controls) {
      for (const word of [...words(labelOf(control)), ...words(control.section ?? "")]) known.add(word)
    }
    for (const line of [...screen.headings, ...screen.texts]) for (const word of words(line)) known.add(word)
  }
  const all = words(text)
  return { all, known: all.filter((word) => known.has(word)) }
}

function linkedScreens(map: AppMapData, name: string) {
  const found = new Set<MapScreen>()
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    if (link.closest("[data-agent-ui]") || words(link.getAttribute("aria-label") ?? link.textContent ?? "").join(" ") !== name) continue
    const url = new URL(link.href, location.href)
    if (url.origin !== location.origin) continue
    const [screen] = screensAt(map, appPath(map, url))
    if (screen) found.add(screen)
  }
  return found
}

function exactScreens(map: AppMapData, target: string) {
  const name = words(target.split(">").at(-1) ?? "").join(" ")
  if (!name) return []
  const same = (text: string | undefined) => words(text ?? "").join(" ") === name
  const found = linkedScreens(map, name)
  for (const screen of map.screens) {
    if (screen.layout) continue
    const segment = screen.path.split("/").filter((part) => part && !/^[:$*{]/.test(part)).at(-1)
    if (
      same(segment) ||
      nameWords(screen.component).join(" ") === name ||
      screen.from.some((link) => same(link.text)) ||
      screen.headings.some(same)
    ) {
      found.add(screen)
    }
  }
  return [...found]
}

function resolveScreen(map: AppMapData, target: string): { screen: MapScreen } | { message: string } {
  const wanted = target.trim()
  if (wanted.startsWith("/")) {
    const exact = map.screens.find((screen) => screen.id === wanted) ?? screensAt(map, wanted)[0]
    return exact ? { screen: exact } : { message: `no screen in the app map has the path ${quote(wanted)}` }
  }
  const exact = exactScreens(map, wanted)
  if (exact.length === 1) return { screen: exact[0] }
  const { known } = queryWords(map, wanted.replace(/>/g, " "))
  if (!known.length) return { message: `no screen in the app map is called ${quote(wanted)}` }
  const scored = (exact.length ? exact : map.screens)
    .filter((screen) => !screen.layout)
    .map((screen) => {
      const path = pathWords(screen.path)
      const around: string[] = [...screenWords(screen), ...screen.headings.flatMap((heading) => words(heading))]
      const score = known.every((word) => around.includes(word))
        ? known.filter((word) => path.includes(word)).length * 2 + known.length
        : 0
      return { screen, score }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || paramCount(a.screen.path) - paramCount(b.screen.path) || a.screen.path.length - b.screen.path.length)
  if (!scored.length) return { message: `no screen in the app map is called ${quote(wanted)}` }
  const [best, next] = scored
  if (next && next.score === best.score && paramCount(next.screen.path) === paramCount(best.screen.path) && next.screen.path.length === best.screen.path.length) {
    const tied = scored.filter((entry) => entry.score === best.score).map((entry) => quote(entry.screen.path))
    const listed = fitted(tied)
    const more = tied.length > listed.length ? ` +${tied.length - listed.length} more` : ""
    return { message: `${quote(wanted)} fits several screens: ${listed.join(", ")}${more}; use a path` }
  }
  return { screen: best.screen }
}

function placeFor(map: AppMapData | null, target: string): Place {
  const wanted = target.trim()
  if (!map) {
    if (!wanted.startsWith("/")) throw new Error(`${NO_MAP} Give a path, like go("/settings")`)
    return { path: wanted }
  }
  const found = resolveScreen(map, wanted)
  if ("message" in found) {
    if (wanted.startsWith("/")) return { path: wanted }
    const screens = map.screens.filter((screen) => !screen.layout)
    throw new Error(`${found.message}. Screens: ${screenList(screens, wanted)}`)
  }
  const path = wanted.startsWith("/") ? wanted : found.screen.path
  const missing = unfilled(path)
  if (missing.length) {
    throw new Error(
      `${quote(path)} needs ${missing.join(", ")}: ${goCall(found.screen)}, or go to a screen that links to it and press the item`
    )
  }
  return { path, screen: found.screen }
}

function urlFor(map: AppMapData | null, path: string) {
  const base = (map?.base ?? "/").replace(/\/$/, "")
  return new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`, location.href)
}

function grouped(controls: readonly MapControl[], cap = KIND_CAP) {
  const kinds = new Map<string, string[]>()
  for (const control of controls) {
    const label = control.label ?? (control.expression ? `{${control.expression}}` : "")
    if (!label) continue
    const list = kinds.get(control.kind) ?? []
    if (!list.includes(label)) list.push(label)
    kinds.set(control.kind, list)
  }
  return [...kinds].map(([kind, labels]) => {
    const shown = labels.slice(0, cap).join(", ")
    return `${kind} ${shown}${labels.length > cap ? ` +${labels.length - cap}` : ""}`
  })
}

function overviewLine(screen: MapScreen) {
  const params = screen.params?.length ? ` (params ${screen.params.join(", ")})` : ""
  const what = screen.layout ? `layout ${displayName(screen)}, around the screens under it` : displayName(screen)
  const headings = [...new Set(screen.headings)].slice(0, 6)
  const parts = [...(headings.length ? [`headings ${headings.join(", ")}`] : []), ...grouped(screen.controls)]
  return `${screen.path}${params} ${what}${parts.length ? `: ${parts.join("; ")}` : ""}`
}

function unseenNote(map: AppMapData) {
  const { translated, dynamic, routes } = map.unseen
  const parts = [
    ...(dynamic ? [`${dynamic} labels come from data`] : []),
    ...(translated ? [`${translated} from translations`] : []),
    ...(routes ? [`${routes} route definitions could not be read`] : []),
  ]
  return parts.length ? ` Not listed by name: ${parts.join(", ")}.` : ""
}

function segmentsOf(path: string) {
  return path.split("/").filter(Boolean)
}

function sectionsAt(screens: readonly MapScreen[], depth: number) {
  const sections = new Map<string, Section>()
  for (const screen of screens) {
    const segments = segmentsOf(screen.path)
    const prefix = `/${segments.slice(0, depth).join("/")}`
    const section = sections.get(prefix) ?? { prefix, under: [] }
    if (segments.length <= depth && !section.head) section.head = screen
    else section.under.push(screen)
    sections.set(prefix, section)
  }
  return [...sections.values()]
}

function sectionsOf(screens: readonly MapScreen[]) {
  let found = sectionsAt(screens, 1)
  for (let depth = 2; depth <= SECTION_DEPTH_CAP; depth++) {
    if (Math.max(...found.map((section) => section.under.length + Number(Boolean(section.head)))) * 2 <= screens.length) break
    found = sectionsAt(screens, depth)
  }
  return found
}

function sectionLine(section: Section, cap: number) {
  const head = section.head ? `${section.head.path} ${displayName(section.head)}` : ""
  if (!section.under.length) return head
  const rest = section.prefix === "/" ? "/" : `${section.prefix}/`
  const listed = section.under.slice(0, cap).map((screen) => screen.path.slice(rest.length) || screen.path)
  const more = section.under.length > cap ? [`+${section.under.length - cap} more`] : []
  const count = `${section.under.length} screens under ${rest}`
  return `${head ? `${head}, and ` : ""}${count}${cap ? `: ${[...listed, ...more].join(", ")}` : ""}`
}

function sectionOverview(map: AppMapData, shown: readonly MapScreen[]): SeeAppResult {
  const groups = sectionsOf(shown)
  const note = `${NOTE}${unseenNote(map)} The app has ${shown.length} screens, too many for one answer, so they are grouped by the start of their path. To see the screens of one group, search with its words (text); for one screen, ask for it by its path (screen).`
  const answer = (cap: number, count = groups.length): SeeAppResult => ({
    note,
    screens: groups.slice(0, count).map((section) => sectionLine(section, cap)),
    ...(count < groups.length ? { more: groups.length - count } : {}),
  })
  const fits = (result: SeeAppResult) => JSON.stringify(result).length <= OVERVIEW_BUDGET
  let low = 0
  let high = Math.max(0, ...groups.map((section) => section.under.length))
  while (low < high) {
    const cap = Math.ceil((low + high) / 2)
    if (fits(answer(cap))) low = cap
    else high = cap - 1
  }
  let count = groups.length
  while (count > 1 && !fits(answer(low, count))) count--
  return answer(low, count)
}

function overview(map: AppMapData): SeeAppResult {
  const shown = map.screens.filter((screen) => !screen.layout || screen.component || screen.controls.length)
  const full = { note: NOTE + unseenNote(map), screens: shown.map(overviewLine) }
  return JSON.stringify(full).length <= OVERVIEW_BUDGET ? full : sectionOverview(map, shown)
}

function closeness(screen: MapScreen, target: string) {
  const wanted = target.startsWith("/") ? pathWords(target) : words(target)
  const around = new Set([...screenWords(screen), ...screen.headings.flatMap((heading) => words(heading))])
  const own = segmentsOf(screen.path)
  const given = target.startsWith("/") ? segmentsOf(target) : []
  let shared = 0
  while (shared < given.length && shared < own.length && given[shared].toLowerCase() === own[shared].toLowerCase()) shared++
  return shared * 2 + wanted.filter((word) => around.has(word)).length
}

function fitted(paths: readonly string[]) {
  const listed: string[] = []
  let size = 0
  for (const path of paths) {
    if (size + path.length + 2 > SCREEN_LIST_BUDGET) break
    listed.push(path)
    size += path.length + 2
  }
  return listed
}

function screenList(screens: readonly MapScreen[], target: string) {
  const all = screens.map((screen) => screen.path).join(", ")
  if (all.length <= SCREEN_LIST_BUDGET) return all
  const close = screens
    .map((screen, at) => ({ screen, at, score: closeness(screen, target) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .map((entry) => entry.screen.path)
  const listed = fitted(close.length ? close : sectionsOf(screens).map((section) => section.prefix))
  const what = close.length ? `the closest of ${screens.length} screens` : `where the ${screens.length} screens start`
  return `${listed.join(", ")} (${what}; see_app with text finds the rest)`
}

function hitsOn(screen: MapScreen, around: readonly string[], wanted: readonly string[], name: readonly string[]) {
  const hits: string[] = []
  for (const control of screen.controls) {
    const own = words(labelOf(control))
    if (!hasWords(own, name) || !hasWords([...own, ...words(control.section ?? ""), ...around], wanted)) continue
    hits.push(`${controlText(control)}${control.section ? ` in ${control.section}` : ""}`)
  }
  return [...new Set(hits)]
}

function howToReach(screen: MapScreen) {
  if (screen.layout) return "it is around the screens under it"
  const from = screen.from.slice(0, 3).map((link) => (link.text ? `${quote(link.text)} on ${link.screen}` : link.screen))
  return `${goCall(screen)}${from.length ? `; linked from ${from.join(", ")}` : ""}`
}

function scoredHits(screen: MapScreen, around: readonly string[], wanted: readonly string[]) {
  const hits: { what: string; score: number }[] = []
  const take = (own: string[], section: string | undefined, what: string) => {
    if (!wanted.some((word) => own.includes(word))) return
    const all = new Set([...own, ...words(section ?? ""), ...around])
    hits.push({ what: `${what}${section ? ` in ${section}` : ""}`, score: wanted.filter((word) => all.has(word)).length })
  }
  for (const control of screen.controls) take(words(labelOf(control)), control.section, controlText(control))
  for (const heading of screen.headings) take(words(heading), undefined, `heading ${quote(heading)}`)
  for (const text of screen.texts) take(words(text), undefined, `text ${quote(text)}`)
  const own = new Set(screenWords(screen))
  const itself = wanted.filter((word) => own.has(word)).length
  if (itself) hits.push({ what: "the screen itself", score: itself })
  return hits
}

function search(map: AppMapData, text: string): SeeAppResult {
  const { all, known } = queryWords(map, text)
  if (!known.length) {
    return {
      found: [],
      message: `Nothing in the app map has the words ${quote(all.join(" "))}. Labels from data or translations are not in the map; the screen may still have it.`,
    }
  }
  const scored = map.screens.map((screen) => {
    const around = [...screenWords(screen), ...ancestors(map, screen).flatMap((parent) => pathWords(parent.path))]
    return { screen, hits: scoredHits(screen, around, known) }
  })
  const best = Math.max(0, ...scored.flatMap((entry) => entry.hits.map((hit) => hit.score)))
  const found = scored
    .map(({ screen, hits }) => ({ screen, lines: [...new Set(hits.filter((hit) => hit.score === best).map((hit) => hit.what))] }))
    .filter((entry) => entry.lines.length)
    .sort((a, b) => b.lines.length - a.lines.length || a.screen.path.length - b.screen.path.length)
  const lines = found.slice(0, FOUND_CAP).map(({ screen, lines: hits }) => {
    const shown = hits.slice(0, HITS_PER_SCREEN).join("; ")
    const more = hits.length > HITS_PER_SCREEN ? ` +${hits.length - HITS_PER_SCREEN} more` : ""
    return `${screen.path} ${displayName(screen)}: ${shown}${more}. Go: ${howToReach(screen)}`
  })
  const missing = all.filter((word) => !known.includes(word))
  const partial = best < known.length ? ` The best matches have ${best} of the words ${quote(known.join(" "))}.` : ""
  return {
    found: lines,
    ...(found.length > FOUND_CAP ? { more: found.length - FOUND_CAP } : {}),
    ...(missing.length || partial ? { message: `${missing.length ? `Words not in the map: ${missing.join(", ")}.` : ""}${partial}`.trim() } : {}),
  }
}

function detail(map: AppMapData, target: string): SeeAppResult {
  const found = resolveScreen(map, target)
  if ("message" in found) {
    return { message: `${found.message[0].toUpperCase()}${found.message.slice(1)}. Screens: ${screenList(map.screens, target)}.` }
  }
  const { screen } = found
  const parents = ancestors(map, screen)
  const lines = [
    `${screen.path} ${displayName(screen)}${screen.layout ? " (layout around the screens under it)" : ""}`,
    `Go: ${howToReach(screen)}`,
  ]
  if (screen.params?.length) lines.push(`Params: ${screen.params.join(", ")}`)
  if (screen.headings.length) lines.push(`Headings: ${[...new Set(screen.headings)].join(", ")}`)
  const sections = new Map<string, MapControl[]>()
  for (const control of screen.controls) {
    const key = control.section ?? ""
    sections.set(key, [...(sections.get(key) ?? []), control])
  }
  for (const [section, controls] of sections) {
    lines.push(`${section || "Controls"}: ${controls.map(controlText).join(", ")}`)
  }
  if (screen.links.length) {
    const links = [...new Set(screen.links.map((link) => `${link.text ? `${quote(link.text)} ` : ""}→ ${link.to}`))]
    lines.push(`Links: ${links.join(", ")}`)
  }
  if (screen.texts.length) {
    const texts = screen.texts.slice(0, TEXT_CAP).map(quote).join(", ")
    lines.push(`Texts: ${texts}${screen.texts.length > TEXT_CAP ? ` +${screen.texts.length - TEXT_CAP}` : ""}`)
  }
  for (const parent of parents) {
    const parts = grouped(parent.controls, 12)
    if (parts.length) lines.push(`Also shown, from ${parent.path} ${displayName(parent)}: ${parts.join("; ")}`)
  }
  const unseen = screen.unseen
  if (unseen && (unseen.dynamic || unseen.translated)) {
    lines.push(
      `Not listed by name: ${[unseen.dynamic ? `${unseen.dynamic} labels from data` : "", unseen.translated ? `${unseen.translated} from translations` : ""].filter(Boolean).join(", ")}`
    )
  }
  return { note: NOTE, screen: lines }
}

async function seeApp(input: unknown): Promise<SeeAppResult> {
  const map = await loadMap()
  if (!map) return { message: NO_MAP }
  const query = (input ?? {}) as { text?: unknown; screen?: unknown }
  if (typeof query.screen === "string" && query.screen.trim()) return detail(map, query.screen)
  if (typeof query.text === "string" && query.text.trim()) return search(map, query.text)
  return overview(map)
}

async function mapHint(target: string, alsoHere = false): Promise<string> {
  let map: AppMapData | null
  try {
    map = await loadMap()
  } catch {
    return ""
  }
  if (!map) return ""
  const segments = target.split(">").map(words).filter((segment) => segment.length)
  const name = segments.pop()
  if (!name) return ""
  const wanted = [...segments.flat(), ...name]
  const here = new Set(currentScreens(map))
  const hits: Hit[] = []
  for (const screen of map.screens) {
    if (here.has(screen)) continue
    const around = [...screenWords(screen), ...ancestors(map, screen).flatMap((parent) => pathWords(parent.path))]
    for (const what of hitsOn(screen, around, wanted, name)) hits.push({ screen, what })
  }
  if (!hits.length) return ""
  const screens = [...new Set(hits.map((hit) => hit.screen))]
  const listed = screens.slice(0, HINT_SCREENS).map((screen) => {
    const what = hits.filter((hit) => hit.screen === screen).map((hit) => hit.what)
    const reach = screen.layout ? `around the screens under ${screen.path}` : howToReach(screen)
    return `${screen.path} (${what.slice(0, 3).join("; ")}): ${reach}`
  })
  const more = screens.length > HINT_SCREENS ? ` and ${screens.length - HINT_SCREENS} more screens` : ""
  if (alsoHere) return ` The app map also has it on another screen: ${listed.join(" | ")}${more}.`
  return ` The app map has it on another screen: ${listed.join(" | ")}${more}. Go there first, then retry the step.`
}

export { appPath, currentScreens, fillParams, mapHint, placeFor, seeApp, urlFor, type Place }
