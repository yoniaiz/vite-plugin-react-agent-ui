import * as React from "react"
import { createPortal } from "react-dom"
import { createRoot } from "react-dom/client"

type Order = { id: string; amount: number; status: string }
type Sort = "ascending" | "descending" | "none"

const PAGE = 5
const ORDERS: Order[] = Array.from({ length: 25 }, (_, i) => ({ id: `O-${101 + i}`, amount: 10 + ((i * 37) % 90), status: i % 2 ? "Paid" : "Pending" }))
const ROW: React.CSSProperties = { display: "flex" }
const CELL: React.CSSProperties = { width: 84, height: 28, overflow: "hidden" }
const NEXT_SORT: Record<Sort, Sort> = { none: "ascending", ascending: "descending", descending: "none" }

function record(key: string, value: unknown) {
  ;(window as unknown as Record<string, unknown>)[key] = value
}

function AmountCell({ value, colindex, onCommit }: { value: number; colindex: number; onCommit: (value: number) => void }) {
  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState(String(value))
  const start = () => {
    setDraft(String(value))
    setEditing(true)
  }
  return (
    <div
      style={CELL}
      role="gridcell"
      aria-colindex={colindex}
      tabIndex={-1}
      onDoubleClick={start}
      onKeyDown={(event) => {
        if (!editing && event.key === "Enter") start()
      }}
    >
      {editing ? (
        <input
          type="number"
          autoFocus
          style={{ width: 76 }}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation()
            if (event.key === "Enter") {
              onCommit(Number(draft))
              setEditing(false)
            }
            if (event.key === "Escape") setEditing(false)
          }}
        />
      ) : (
        value
      )}
    </div>
  )
}

function RowMenu({ onArchive }: { onArchive: () => void }) {
  const [open, setOpen] = React.useState(false)
  const button = React.useRef<HTMLButtonElement>(null)
  const box = button.current?.getBoundingClientRect()
  React.useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false)
    document.addEventListener("keydown", close)
    return () => document.removeEventListener("keydown", close)
  }, [open])
  return (
    <>
      <button ref={button} type="button" aria-label="more" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        ⋮
      </button>
      {open && box
        ? createPortal(
            <div role="menu" style={{ position: "fixed", top: box.bottom, left: box.left, background: "white" }}>
              <div
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  onArchive()
                  setOpen(false)
                }}
              >
                Archive
              </div>
              <div role="menuitem" tabIndex={-1} onClick={() => setOpen(false)}>
                Duplicate
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  )
}

function Orders() {
  const [rows, setRows] = React.useState(ORDERS)
  const [selected, setSelected] = React.useState<string[]>([])
  const [sort, setSort] = React.useState<Sort>("none")
  const [page, setPage] = React.useState(0)
  const sorted = sort === "none" ? rows : [...rows].sort((a, b) => (sort === "ascending" ? a.amount - b.amount : b.amount - a.amount))
  const pages = Math.ceil(sorted.length / PAGE)
  const shown = sorted.slice(page * PAGE, page * PAGE + PAGE)
  const update = (next: Order[]) => {
    setRows(next)
    record("__orders", next)
  }
  return (
    <section aria-label="Orders">
      <div role="grid" aria-label="Orders" aria-rowcount={rows.length + 1}>
        <div role="row" style={ROW}>
          <div style={CELL} role="columnheader" aria-colindex={1}>
            <input type="checkbox" aria-label="Select all rows" checked={selected.length === rows.length} onChange={() => setSelected(selected.length ? [] : rows.map((row) => row.id))} />
          </div>
          <div style={CELL} role="columnheader" aria-colindex={2} aria-sort="none">
            Order
          </div>
          <div style={CELL} role="columnheader" aria-colindex={3} aria-sort={sort} onClick={() => setSort(NEXT_SORT[sort])}>
            Amount
          </div>
          <div style={CELL} role="columnheader" aria-colindex={4}>
            Status
          </div>
          <div style={CELL} role="columnheader" aria-colindex={5}>
            Actions
          </div>
        </div>
        {shown.map((row) => {
          const on = selected.includes(row.id)
          return (
            <div role="row" key={row.id} aria-selected={on} style={ROW}>
              <div style={CELL} role="gridcell" aria-colindex={1}>
                <input
                  key={`${row.id}-${on}`}
                  type="checkbox"
                  aria-label="Select row"
                  checked={on}
                  onChange={() => {
                    const next = on ? selected.filter((id) => id !== row.id) : [...selected, row.id].sort()
                    setSelected(next)
                    record("__selected", next)
                  }}
                />
              </div>
              <div style={CELL} role="gridcell" aria-colindex={2}>
                {row.id}
              </div>
              <AmountCell value={row.amount} colindex={3} onCommit={(amount) => update(rows.map((item) => (item.id === row.id ? { ...item, amount } : item)))} />
              <div style={CELL} role="gridcell" aria-colindex={4}>
                {row.status}
              </div>
              <div style={CELL} role="gridcell" aria-colindex={5}>
                <RowMenu onArchive={() => update(rows.map((item) => (item.id === row.id ? { ...item, status: "Archived" } : item)))} />
              </div>
            </div>
          )
        })}
      </div>
      <div>
        <span>
          Page {page + 1} of {pages}
        </span>
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <button type="button" disabled={page === pages - 1} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    </section>
  )
}

function People() {
  const [sort, setSort] = React.useState<Sort>("none")
  const people = ["Grace", "Ada", "Alan"]
  const shown = sort === "none" ? people : [...people].sort((a, b) => (sort === "ascending" ? a.localeCompare(b) : b.localeCompare(a)))
  return (
    <section aria-label="People">
      <table>
        <thead>
          <tr>
            <th aria-sort={sort}>
              <button type="button" onClick={() => setSort(sort === "ascending" ? "descending" : "ascending")}>
                Name
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((name) => (
            <tr key={name}>
              <td>{name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(
    <>
      <Orders />
      <People />
    </>
  )
}

export { mount }
