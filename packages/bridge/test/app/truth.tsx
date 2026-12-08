import * as React from "react"
import { createRoot } from "react-dom/client"

const PEOPLE = ["Ada Byron", "Alan Turing", "Grace Hopper"]
const SEARCH_MS = 600
const REVERT_MS = 300

function Menu() {
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState("draft.txt")
  return (
    <section aria-label="Menu">
      <p>File: {name}</p>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        Actions
      </button>
      {open ? (
        <div role="menu" aria-label="Actions">
          <div role="menuitem" tabIndex={-1} onClick={() => setOpen(false)}>
            Broken
          </div>
          <div
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              setName("renamed.txt")
              setOpen(false)
            }}
          >
            Rename
          </div>
        </div>
      ) : null}
    </section>
  )
}

function Branch({ label, opens, children }: { label: string; opens: boolean; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  return (
    <li role="treeitem" aria-expanded={open} aria-selected={false}>
      <div onClick={() => opens && setOpen(!open)}>{label}</div>
      {open ? <ul role="group">{children}</ul> : null}
    </li>
  )
}

function Tree() {
  return (
    <ul role="tree" aria-label="Folders">
      <Branch label="Reports" opens>
        <li role="treeitem" aria-selected={false}>
          q1.pdf
        </li>
      </Branch>
      <Branch label="Locked" opens={false}>
        <li role="treeitem" aria-selected={false}>
          secret.pdf
        </li>
      </Branch>
    </ul>
  )
}

function Table() {
  const [sort, setSort] = React.useState<"none" | "ascending" | "descending">("none")
  const rows = [3, 1, 2].sort((a, b) => (sort === "none" ? 0 : sort === "ascending" ? a - b : b - a))
  return (
    <table aria-label="Orders">
      <thead>
        <tr>
          <th>
            <input type="checkbox" aria-label="Select all" />
          </th>
          <th aria-sort={sort} tabIndex={0} onClick={() => setSort(sort === "ascending" ? "descending" : "ascending")}>
            Total
          </th>
          <th aria-sort="none" tabIndex={0}>
            Notes
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row}>
            <td>
              <input type="checkbox" aria-label={`Select ${row}`} />
            </td>
            <td>{row * 10}</td>
            <td>Order {row}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Form() {
  const [step, setStep] = React.useState(1)
  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState("")
  return (
    <form aria-label="Voucher" onSubmit={(event) => event.preventDefault()}>
      {step === 1 ? (
        <div>
          <label>
            Code <input value={code} onChange={(event) => setCode(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby="code-error" />
          </label>
          <span id="code-error">{error}</span>
        </div>
      ) : (
        <p>Voucher applied</p>
      )}
      <button
        type="button"
        onClick={() => {
          if (/^[A-Z]{4}$/.test(code)) {
            setError("")
            setStep(2)
          } else setError("Use four capital letters")
        }}
      >
        Continue
      </button>
    </form>
  )
}

function Revert() {
  const [express, setExpress] = React.useState(false)
  const [item, setItem] = React.useState("")
  const [items, setItems] = React.useState<string[]>([])
  return (
    <section aria-label="Delivery">
      <label>
        <input
          type="checkbox"
          checked={express}
          onChange={(event) => {
            setExpress(event.target.checked)
            if (event.target.checked) setTimeout(() => setExpress(false), REVERT_MS)
          }}
        />
        Express
      </label>
      <label>
        Item <input value={item} onChange={(event) => setItem(event.target.value)} />
      </label>
      <button
        type="button"
        onClick={() => {
          setItems([...items, item])
          setItem("")
        }}
      >
        Add
      </button>
      <p data-testid="items">{items.join(", ")}</p>
    </section>
  )
}

function Remount() {
  const [on, setOn] = React.useState(false)
  return (
    <section aria-label="Remount">
      <button key={String(on)} type="button" role="checkbox" aria-checked={on} aria-label="Gift wrap" onClick={() => setTimeout(() => setOn(!on), 0)} />
    </section>
  )
}

function Owner() {
  const [value, setValue] = React.useState("")
  const [options, setOptions] = React.useState<string[]>([])
  const [loading, setLoading] = React.useState(false)
  const [owner, setOwner] = React.useState("")
  React.useEffect(() => {
    if (!value.trim() || value === owner) return
    setLoading(true)
    const timer = setTimeout(() => {
      setOptions(PEOPLE.filter((name) => name.toLowerCase().includes(value.toLowerCase())))
      setLoading(false)
    }, SEARCH_MS)
    return () => clearTimeout(timer)
  }, [value, owner])
  const open = loading || options.length > 0
  return (
    <section aria-label="Owner">
      <style>{"@keyframes spin { to { transform: rotate(360deg) } } .spinner { display: inline-block; width: 10px; height: 10px; border: 2px solid; animation: spin 1s linear infinite }"}</style>
      <label htmlFor="owner">Owner</label>
      <div>
        <input
          id="owner"
          role="combobox"
          aria-expanded={open}
          aria-controls="owner-list"
          aria-autocomplete="list"
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setOptions([])
          }}
        />
        {loading ? <span className="spinner" /> : null}
      </div>
      {open && !loading ? (
        <ul role="listbox" id="owner-list">
          {options.map((name) => (
            <li
              key={name}
              role="option"
              aria-selected={false}
              onClick={() => {
                setOwner(name)
                setValue(name)
                setOptions([])
              }}
            >
              {name}
            </li>
          ))}
        </ul>
      ) : null}
      <p data-testid="owner">{owner}</p>
    </section>
  )
}

function Parcels() {
  const [shipped, setShipped] = React.useState<string[]>([])
  return (
    <ul aria-label="Parcels">
      {["Parcel 7 Berlin", "Parcel 8 Lisbon"].map((parcel) => (
        <li key={parcel}>
          {parcel} <input type="checkbox" aria-label="Hold" />
          <button type="button" onClick={() => setShipped([...shipped, parcel])}>
            Ship
          </button>
        </li>
      ))}
      <li data-testid="shipped">{shipped.join(", ")}</li>
    </ul>
  )
}

function Truth() {
  return (
    <main>
      <Menu />
      <Tree />
      <Table />
      <Form />
      <Revert />
      <Remount />
      <Owner />
      <Parcels />
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Truth />)
}

export { mount }
