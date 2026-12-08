import * as React from "react"
import { createRoot } from "react-dom/client"
import type { LiveSource } from "@agent-ui/types"

type Seen = { component: string; root: Element; props: Record<string, string>; depth: number }

const seen = new Set<Seen>()

function useSeen(component: string, props: Record<string, unknown>, depth: number) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const strings = Object.fromEntries(Object.entries(props).filter(([, value]) => typeof value === "string")) as Record<string, string>
    const entry = { component, root: ref.current!, props: strings, depth }
    seen.add(entry)
    return () => void seen.delete(entry)
  })
  return ref
}

export const live: LiveSource = {
  data: () => [],
  read: () => undefined,
  subscribe: () => () => {},
  actions: () => [],
  hooks: () => ({}),
  guard: (value) => value,
  overview: () => ({ data: [], moreData: 0, actions: [], moreActions: 0 }),
  propsAt: (el) =>
    [...seen]
      .filter((entry) => entry.root.contains(el))
      .sort((a, b) => (a.root === b.root ? b.depth - a.depth : a.root.contains(b.root) ? 1 : -1)),
}

function Saved() {
  const [values, setValues] = React.useState<Record<string, string>>({})
  React.useEffect(() => {
    const update = (event: Event) => {
      const input = event.target as HTMLInputElement
      setValues((all) => ({ ...all, [input.dataset.testid!]: input.value }))
    }
    document.addEventListener("input", update)
    return () => document.removeEventListener("input", update)
  }, [])
  return <output data-testid="values" style={{ display: "block", marginTop: 200 }}>{JSON.stringify(values)}</output>
}

function PayeeInput(props: { field: string }) {
  const ref = useSeen("PayeeInput", props, 1)
  return (
    <div ref={ref}>
      <input data-testid="payee" />
    </div>
  )
}

function Amounts(props: { label: string }) {
  const ref = useSeen("Amounts", props, 1)
  return (
    <div ref={ref} style={{ display: "flex", gap: 8 }}>
      <input data-testid="debit" />
      <input data-testid="credit" />
    </div>
  )
}

function Plain() {
  const ref = useSeen("Plain", {}, 2)
  return (
    <div ref={ref}>
      <input data-testid="memo" />
    </div>
  )
}

function Section(props: { title: string; children: React.ReactNode }) {
  const ref = useSeen("Section", { title: props.title }, 1)
  return <div ref={ref}>{props.children}</div>
}

function Hinted(props: { label: string }) {
  const ref = useSeen("Hinted", props, 1)
  return (
    <div ref={ref}>
      <input data-testid="hinted" placeholder="Search notes" />
    </div>
  )
}

function Owned(props: { label: string }) {
  const ref = useSeen("Owned", props, 1)
  return (
    <div ref={ref}>
      <input data-testid="owned" aria-label="Reference" />
    </div>
  )
}

function App() {
  return (
    <main style={{ display: "grid", gap: 80, padding: 16 }}>
      <PayeeInput field="payee" />
      <Amounts label="Amounts" />
      <Section title="Memo">
        <Plain />
      </Section>
      <Hinted label="Notes" />
      <Owned label="Code" />
      <Saved />
    </main>
  )
}

export function mount(root: HTMLElement) {
  createRoot(root).render(<App />)
}
