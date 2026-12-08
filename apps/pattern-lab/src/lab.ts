type State = Record<string, unknown>
type Outcome = true | string
type Case = {
  id: string
  library: string
  task: string
  expect?: "change" | "refuse"
  check: (state: State) => Outcome
}
type ScreenInfo = {
  id: string
  path: string
  pattern: number
  patternName: string
  library: string
  title: string
  summary: string
  cases: Case[]
}

const states: Record<string, State> = {}
const listeners = new Set<() => void>()

function report(screen: string, patch: State) {
  states[screen] = { ...states[screen], ...patch }
  for (const listener of listeners) listener()
}

function stateOf(screen: string): State {
  return states[screen] ?? {}
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function checkCase(screen: string, item: Case): Outcome {
  try {
    return item.check(stateOf(screen))
  } catch (error) {
    return `check threw: ${String((error as Error)?.message ?? error)}`
  }
}

function same(actual: unknown, expected: unknown, what: string): Outcome {
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  return a === e ? true : `${what} is ${a ?? "unset"}, wanted ${e}`
}

function untouched(actual: unknown, what: string): Outcome {
  return actual === undefined || actual === false || (Array.isArray(actual) && actual.length === 0)
    ? true
    : `${what} changed to ${JSON.stringify(actual)}`
}

const lab = { report }

export { checkCase, lab, same, stateOf, subscribe, untouched }
export type { Case, Outcome, ScreenInfo, State }
