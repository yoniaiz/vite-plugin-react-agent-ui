import * as React from "react"
import { createRoot } from "react-dom/client"

export { live } from "virtual:agent-ui-live"

type Node = { name: string; children?: Node[] }

const ROW = 30
const VIEW = 300
const ITEMS = Array.from({ length: 2000 }, (_, index) => ({ id: index + 1, title: `Task ${index + 1}`, owner: index % 2 ? "Ana" : "Ben" }))
const INVOICES = Array.from({ length: 3000 }, (_, index) => `INV-${20001 + index}`)
const FRUITS = Array.from({ length: 2000 }, (_, index) => (index === 1990 ? "Yak" : `Option ${index + 1}`))
const FEED_PAGE = 20
const FEED_TOTAL = 120
const COMMENT_PAGE = 10
const COMMENT_TOTAL = 50
const LOAD_MS = 300
const TREE: Node[] = [
  { name: "Projects", children: [{ name: "Atlas", children: [{ name: "notes.md" }, { name: "plan.md" }] }, { name: "Borealis", children: [{ name: "notes.md" }] }] },
  { name: "Archive", children: [{ name: "old.md" }] },
]

function store(key: string, value: unknown) {
  ;(window as unknown as Record<string, unknown>)[key] = value
}

function windowOf(top: number, count: number) {
  const first = Math.max(0, Math.floor(top / ROW) - 2)
  return Array.from({ length: Math.min(count - first, VIEW / ROW + 4) }, (_, offset) => first + offset)
}

function useScroll() {
  const [top, setTop] = React.useState(0)
  return { top, onScroll: (event: React.UIEvent<HTMLDivElement>) => setTop(event.currentTarget.scrollTop) }
}

function Tasks() {
  const { top, onScroll } = useScroll()
  const [archived, setArchived] = React.useState<number[]>([])
  return (
    <section aria-label="Tasks">
      <h2>Tasks</h2>
      <div data-testid="tasks" onScroll={onScroll} style={{ height: VIEW, overflow: "auto", border: "1px solid" }}>
        <div style={{ height: ITEMS.length * ROW, position: "relative" }}>
          {windowOf(top, ITEMS.length).map((index) => {
            const item = ITEMS[index]
            return (
              <div key={item.id} style={{ position: "absolute", top: 0, transform: `translateY(${index * ROW}px)`, height: ROW, display: "flex", gap: 8 }}>
                <span>{item.title}</span>
                <span>{item.owner}</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = [...archived, item.id]
                    setArchived(next)
                    store("__archived", next)
                  }}
                >
                  {archived.includes(item.id) ? "Archived" : "Archive"}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function Invoices() {
  const { top, onScroll } = useScroll()
  return (
    <section aria-label="Invoices">
      <h2>Invoices</h2>
      <div role="list" aria-label="Invoices" onScroll={onScroll} style={{ height: VIEW, overflow: "auto", position: "relative" }}>
        <div style={{ height: INVOICES.length * ROW }} />
        {windowOf(top, INVOICES.length).map((index) => (
          <div key={index} role="listitem" aria-posinset={index + 1} aria-setsize={INVOICES.length} style={{ position: "absolute", top: index * ROW, height: ROW }}>
            <span>{INVOICES[index]}</span>
            <button type="button" onClick={() => store("__paid", INVOICES[index])}>
              Pay
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}

function Feed() {
  const [count, setCount] = React.useState(FEED_PAGE)
  const [loading, setLoading] = React.useState(false)
  const end = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const node = end.current
    if (!node) return
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting || loading || count >= FEED_TOTAL) return
      setLoading(true)
      setTimeout(() => {
        setCount((value) => Math.min(FEED_TOTAL, value + FEED_PAGE))
        setLoading(false)
      }, LOAD_MS)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [count, loading])
  return (
    <section aria-label="Updates">
      <h2>Updates</h2>
      <div style={{ height: VIEW, overflow: "auto" }} aria-busy={loading}>
        {Array.from({ length: count }, (_, index) => index + 1).map((id) => (
          <article key={id}>
            <span>Update #{id}</span>
            <button type="button" onClick={() => store("__liked", id)}>
              Like
            </button>
          </article>
        ))}
        <div ref={end} style={{ minHeight: 1 }}>
          {loading ? "Loading…" : ""}
        </div>
      </div>
    </section>
  )
}

function Comments() {
  const [count, setCount] = React.useState(COMMENT_PAGE)
  const [loading, setLoading] = React.useState(false)
  return (
    <section aria-label="Comments">
      <h2>Comments</h2>
      {Array.from({ length: count }, (_, index) => index + 1).map((id) => (
        <div key={id}>
          <span>Comment #{id}</span>
          <button type="button" onClick={() => store("__flagged", id)}>
            Flag
          </button>
        </div>
      ))}
      {count < COMMENT_TOTAL ? (
        <button
          type="button"
          disabled={loading}
          onClick={() => {
            setLoading(true)
            setTimeout(() => {
              setCount((value) => value + COMMENT_PAGE)
              setLoading(false)
            }, LOAD_MS)
          }}
        >
          {loading ? "Loading…" : "Load more"}
        </button>
      ) : null}
    </section>
  )
}

function Elsewhere() {
  return (
    <section aria-label="Photos">
      <h2>Photos</h2>
      <button type="button" onClick={() => store("__photos", true)}>
        Show more
      </button>
    </section>
  )
}

function Branch({ node, level, path }: { node: Node; level: number; path: string }) {
  const [open, setOpen] = React.useState(false)
  const id = `${path}/${node.name}`
  return (
    <li role="treeitem" aria-level={level} aria-expanded={node.children ? open : undefined} aria-selected={false}>
      <div onClick={() => (node.children ? setOpen(!open) : store("__opened", id))}>{node.name}</div>
      {node.children && open ? (
        <ul role="group">
          {node.children.map((child) => (
            <Branch key={child.name} node={child} level={level + 1} path={id} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

function Files() {
  return (
    <section aria-label="Files">
      <h2>Files</h2>
      <ul role="tree" aria-label="Files">
        {TREE.map((node) => (
          <Branch key={node.name} node={node} level={1} path="" />
        ))}
      </ul>
    </section>
  )
}

function Picker() {
  const [open, setOpen] = React.useState(false)
  const [value, setValue] = React.useState("")
  const [active, setActive] = React.useState(0)
  const { top, onScroll } = useScroll()
  const list = React.useRef<HTMLDivElement>(null)
  const typed = React.useRef({ text: "", at: 0 })
  React.useEffect(() => {
    if (open) list.current?.focus()
  }, [open])
  const pick = (label: string) => {
    setValue(label)
    setOpen(false)
    store("__fruit", label)
  }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key.length !== 1 || !/\w/.test(event.key)) return
    const now = Date.now()
    typed.current = { text: (now - typed.current.at < 800 ? typed.current.text : "") + event.key.toLowerCase(), at: now }
    const found = FRUITS.findIndex((label) => label.toLowerCase().startsWith(typed.current.text))
    if (found < 0) return
    setActive(found)
    if (list.current) list.current.scrollTop = found * ROW
  }
  return (
    <section aria-label="Pick">
      <h2>Pick</h2>
      <span id="fruit-label">Fruit</span>
      <div role="combobox" tabIndex={0} aria-haspopup="listbox" aria-controls="fruits" aria-expanded={open} aria-labelledby="fruit-label" onClick={() => setOpen(!open)}>
        {value || "Choose"}
      </div>
      {open ? (
        <div
          ref={list}
          id="fruits"
          role="listbox"
          aria-labelledby="fruit-label"
          tabIndex={-1}
          aria-activedescendant={`fruit-${active}`}
          onKeyDown={onKeyDown}
          onScroll={onScroll}
          style={{ height: 200, overflow: "auto", position: "relative" }}
        >
          <div style={{ height: FRUITS.length * ROW }} />
          {windowOf(top, FRUITS.length).map((index) => (
            <div key={index} id={`fruit-${index}`} role="option" aria-selected={FRUITS[index] === value} onClick={() => pick(FRUITS[index])} style={{ position: "absolute", top: index * ROW, height: ROW }}>
              {FRUITS[index]}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  )
}

function Unrendered() {
  return (
    <main style={{ padding: 4 }}>
      <Tasks />
      <Invoices />
      <Feed />
      <Comments />
      <Elsewhere />
      <Files />
      <Picker />
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Unrendered />)
}

export { mount }
