import * as React from "react"
import { createPortal } from "react-dom"
import { createRoot } from "react-dom/client"

type Draft = { date: string; payee: string; notes: string; category: string; payment: string }
type Rule = { field: string; op: string; payee: string; category: string }
type Column = { key: keyof Draft; title: string; width: number; list?: string[]; tags?: boolean }

const payees = ["Kroger", "Kroger Express", "Publix", "Whole Foods"]
const categories = ["Food", "Fast food", "Bills", "Savings"]
const fields = ["imported payee", "payee", "notes", "category"]
const ops = ["is", "one of", "is not", "not one of"]

const columns: Column[] = [
  { key: "date", title: "Date", width: 84 },
  { key: "payee", title: "Payee", width: 96, list: payees },
  { key: "notes", title: "Notes", width: 84, tags: true },
  { key: "category", title: "Category", width: 96, list: categories },
  { key: "payment", title: "Payment", width: 64 },
]

const blank: Draft = { date: "01/01/2017", payee: "", notes: "", category: "", payment: "" }
const cell: React.CSSProperties = { boxSizing: "border-box", height: 28, display: "flex", alignItems: "center", overflow: "hidden" }
const line: React.CSSProperties = { display: "flex", flexDirection: "row" }
const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", height: 26, minWidth: 0 }

function record<T>(key: string, value: T) {
  const store = window as unknown as Record<string, T[]>
  store[key] = [...(store[key] ?? []), value]
}

function Autocomplete(props: {
  value: string
  items: string[]
  label?: string
  autoFocus?: boolean
  onPick: (value: string) => void
  onDone?: () => void
}) {
  const [text, setText] = React.useState(props.value)
  const [open, setOpen] = React.useState(false)
  const [box, setBox] = React.useState<DOMRect | null>(null)
  const ref = React.useRef<HTMLInputElement>(null)
  const shown = props.items.filter((item) => item.toLowerCase().includes(text.toLowerCase()))
  const measure = () => ref.current && setBox(ref.current.getBoundingClientRect())
  const pick = (item: string) => {
    setText(item)
    setOpen(false)
    props.onPick(item)
    props.onDone?.()
  }
  return (
    <div role="combobox" aria-haspopup="listbox" aria-expanded={open} style={{ width: "100%" }}>
      <input
        ref={ref}
        style={input}
        aria-autocomplete="list"
        aria-controls={open ? "menu-never-rendered" : undefined}
        {...(props.label ? { "aria-label": props.label } : {})}
        autoFocus={props.autoFocus}
        value={text}
        onFocus={() => {
          measure()
          setOpen(true)
        }}
        onChange={(event) => {
          measure()
          setText(event.target.value)
          setOpen(true)
        }}
        onBlur={() => {
          setOpen(false)
          setText(props.value)
          props.onDone?.()
        }}
      />
      {open &&
        box &&
        createPortal(
          <div style={{ display: "contents" }}>
            <div style={{ position: "fixed", top: box.bottom + 2, left: box.left, width: 160, background: "white", border: "1px solid #999", zIndex: 10 }}>
              {text && (
                <button type="button" style={{ display: "block" }} onMouseDown={(event) => event.preventDefault()} onClick={() => pick(text)}>
                  Create “{text}”
                </button>
              )}
              {shown.map((item, index) => (
                <button key={item} type="button" role="option" aria-selected={index === 0} style={{ display: "block" }} onMouseDown={(event) => event.preventDefault()} onClick={() => pick(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}

function Editor(props: { column: Column; draft: Draft; set: (value: string) => void; done: () => void }) {
  const { column, draft } = props
  if (column.list) {
    return <Autocomplete value={draft[column.key]} items={column.list} autoFocus onPick={props.set} onDone={props.done} />
  }
  return (
    <input
      style={input}
      autoFocus
      {...(column.tags ? { role: "combobox", "aria-label": column.title, "aria-expanded": false, "aria-autocomplete": "list" as const } : {})}
      value={draft[column.key]}
      onChange={(event) => props.set(event.target.value)}
      onBlur={props.done}
    />
  )
}

function Transactions() {
  const [adding, setAdding] = React.useState(false)
  const [draft, setDraft] = React.useState<Draft>(blank)
  const [exposed, setExposed] = React.useState<keyof Draft | null>("date")
  const [rows, setRows] = React.useState<Draft[]>([
    { date: "01/02/2017", payee: "Publix", notes: "", category: "Food", payment: "20.00" },
    { date: "01/03/2017", payee: "Whole Foods", notes: "", category: "Food", payment: "31.50" },
  ])
  return (
    <section style={{ width: 470 }}>
      <div style={{ ...line, gap: 6, marginBottom: 12 }}>
        <button type="button" onClick={() => (setAdding(true), setDraft(blank), setExposed("date"))}>
          Add New
        </button>
        <button type="button">Filter</button>
        <input placeholder="Search" style={{ width: 120 }} />
      </div>
      <div style={line}>
        {columns.map((column) => (
          <div key={column.key} style={{ ...cell, width: column.width }}>
            <button type="button">{column.title}</button>
          </div>
        ))}
      </div>
      {adding && (
        <div data-testid="new-transaction">
          <div style={line}>
            {columns.map((column) => (
              <div key={column.key} style={{ ...cell, width: column.width }}>
                {exposed === column.key ? (
                  <Editor
                    column={column}
                    draft={draft}
                    set={(value) => setDraft((current) => ({ ...current, [column.key]: value }))}
                    done={() => setExposed((current) => (current === column.key ? null : current))}
                  />
                ) : (
                  <div style={{ width: "100%", height: "100%" }} onClick={() => setExposed(column.key)}>
                    {draft[column.key]}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div style={{ ...line, gap: 6 }}>
            <button type="button" onClick={() => setAdding(false)}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                record("__added", draft)
                setRows((list) => [draft, ...list])
                setAdding(false)
              }}
            >
              Add
            </button>
          </div>
        </div>
      )}
      {rows.map((row, index) => (
        <div key={index} style={line}>
          {columns.map((column) => (
            <div key={column.key} style={{ ...cell, width: column.width }}>
              {row[column.key]}
            </div>
          ))}
          <div style={cell}>
            <button type="button">Details</button>
          </div>
        </div>
      ))}
    </section>
  )
}

function Picker(props: { name: string; items: string[]; onPick: (item: string) => void }) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        {props.name}
      </button>
      {open &&
        createPortal(
          <div role="dialog" aria-modal="true" style={{ position: "fixed", top: 40, left: 40, background: "white", border: "1px solid #999", zIndex: 20 }}>
            <div role="menu">
              {props.items.map((item) => (
                <button key={item} type="button" style={{ display: "block" }} onClick={() => (props.onPick(item), setOpen(false))}>
                  {item}
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </>
  )
}

function RuleEditor(props: { close: () => void }) {
  const [rule, setRule] = React.useState<Rule>({ field: "payee", op: "is", payee: "", category: "" })
  const [entries, setEntries] = React.useState(["condition", "action"])
  const set = (key: keyof Rule) => (value: string) => setRule((current) => ({ ...current, [key]: value }))
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Modal dialog" style={{ position: "fixed", inset: 0, background: "white", padding: 12 }}>
      {entries.includes("condition") && (
        <div style={{ ...line, gap: 6, marginBottom: 8 }}>
          <Picker name={rule.field} items={fields} onPick={set("field")} />
          <Picker name={rule.op} items={ops} onPick={set("op")} />
          <div style={{ width: 140 }}>
            <Autocomplete value={rule.payee} items={payees} label="Payee" onPick={set("payee")} />
          </div>
          <button type="button" onClick={() => setEntries((list) => list.filter((entry) => entry !== "condition"))}>
            Delete entry
          </button>
        </div>
      )}
      {entries.includes("action") && (
        <div style={{ ...line, gap: 6, marginBottom: 8 }}>
          <button type="button">set</button>
          <button type="button">category</button>
          <div style={{ width: 140 }}>
            <Autocomplete value={rule.category} items={categories} onPick={set("category")} />
          </div>
          <button type="button" onClick={() => setEntries((list) => list.filter((entry) => entry !== "action"))}>
            Delete entry
          </button>
        </div>
      )}
      <output data-testid="entries">{entries.join(",")}</output>
      <div style={{ ...line, gap: 6 }}>
        <button type="button" onClick={props.close}>
          Cancel
        </button>
        <button type="button" onClick={() => (record("__rules", rule), props.close())}>
          Save
        </button>
      </div>
    </div>,
    document.body
  )
}

function Grid() {
  const [editing, setEditing] = React.useState(false)
  return (
    <main style={{ margin: 0, padding: 4 }}>
      <h2>Bank of America</h2>
      <button type="button" onClick={() => setEditing(true)}>
        Add new rule
      </button>
      <Transactions />
      {editing && <RuleEditor close={() => setEditing(false)} />}
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Grid />)
}

export { mount }
