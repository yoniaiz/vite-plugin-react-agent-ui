type ReadinessKind = "no-name" | "unlabelled-field" | "hidden-icon" | "hover-only" | "signature"

type ReadinessEntry = {
  kind: ReadinessKind
  element: string
  near?: string
  at?: string
  fix: string
  count?: number
}

type ReadinessReport = {
  screen: string
  url: string
  checkedAt: string
  entries: ReadinessEntry[]
}

type ScreenFacts = {
  id: string
  path: string
  parent?: string
  layout?: boolean
  component?: string
  unlabelled: { kind: string; at: string }[]
}

type ReadinessFacts = {
  base: string
  screens: ScreenFacts[]
}

type Readiness = {
  report(dialog?: Element): Promise<ReadinessReport>
  reports(): ReadinessReport[]
  update(facts: ReadinessFacts): void
}

const KIND_LABELS: Record<ReadinessKind, string> = {
  "no-name": "controls with no name",
  "unlabelled-field": "form fields with no label",
  "hidden-icon": "icons that carry meaning but are hidden from the accessibility tree",
  "hover-only": "controls that only a mouse over them shows (a CSS :hover rule)",
  signature: "signature pads, which agents leave to the person",
}

export { KIND_LABELS }
export type { Readiness, ReadinessEntry, ReadinessFacts, ReadinessKind, ReadinessReport, ScreenFacts }
