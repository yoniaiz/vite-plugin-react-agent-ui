import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import type { AppMap } from "@agent-ui/code-reader"
import { KIND_LABELS, type ReadinessFacts, type ReadinessKind, type ReadinessReport } from "./readiness-types.ts"

type Seen = { at: string; screens: Record<string, { url: string; counts: Partial<Record<ReadinessKind, number>> }> }

const SEEN_FILE = "readiness-seen.json"

const located = (loc: { file: string; line: number; column: number }) => `${loc.file}:${loc.line}:${loc.column}`

function readinessFacts(map: AppMap | null, base: string): ReadinessFacts {
  const facts = (map?.screens ?? []).map((screen) => ({
    id: screen.id,
    path: screen.path,
    ...(screen.parent ? { parent: screen.parent } : {}),
    ...(screen.layout ? { layout: true } : {}),
    ...(screen.component?.loc ? { component: `${screen.component.name} (${located(screen.component.loc)})` } : {}),
    unlabelled: screen.controls
      .filter((control) => control.label === undefined && !control.translation && !control.labelExpression)
      .map((control) => ({ kind: control.kind, at: located(control.loc) })),
  }))
  return { base: map?.hash ? "#" : base, screens: facts }
}

function counts(entries: { kind: ReadinessKind }[]) {
  const out: Partial<Record<ReadinessKind, number>> = {}
  for (const entry of entries) out[entry.kind] = (out[entry.kind] ?? 0) + 1
  return out
}

function countText(byKind: Partial<Record<ReadinessKind, number>>) {
  return Object.entries(byKind)
    .map(([kind, n]) => `${KIND_LABELS[kind as ReadinessKind]} ${n}`)
    .join(", ")
}

function recordSeen(cacheDir: string, report: ReadinessReport) {
  const file = path.join(cacheDir, "agent-ui", SEEN_FILE)
  let seen: Seen = { at: report.checkedAt, screens: {} }
  try {
    seen = JSON.parse(readFileSync(file, "utf8")) as Seen
  } catch {}
  seen.at = report.checkedAt
  seen.screens[report.screen] = { url: report.url, counts: counts(report.entries) }
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(seen, null, 2))
}

function buildSummary(cacheDir: string): string[] {
  let seen: Seen | null = null
  try {
    seen = JSON.parse(readFileSync(path.join(cacheDir, "agent-ui", SEEN_FILE), "utf8")) as Seen
  } catch {}
  const pages = seen ? Object.values(seen.screens) : []
  const total: Partial<Record<ReadinessKind, number>> = {}
  for (const page of pages) for (const [kind, n] of Object.entries(page.counts)) total[kind as ReadinessKind] = (total[kind as ReadinessKind] ?? 0) + n
  const sum = Object.values(total).reduce((a, b) => a + b, 0)
  return [
    seen
      ? `agent readiness, last dev run ${seen.at.slice(0, 10)}: ${sum} ${sum === 1 ? "gap" : "gaps"} that agents and screen-reader users can't get past on ${pages.length} screens${sum ? ` (${countText(total)})` : ""}; each is listed with its fix in the browser console`
      : "agent readiness: open the app's screens in the dev server to see each gap that agents and screen-reader users can't get past, with its fix, in the browser console",
    "  turn this off with agentUI({ readiness: false })",
  ]
}

export { buildSummary, readinessFacts, recordSeen }
