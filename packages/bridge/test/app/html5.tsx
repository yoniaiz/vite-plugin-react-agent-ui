import * as React from "react"
import { DndProvider, useDrag, useDrop } from "react-dnd"
import { HTML5Backend } from "react-dnd-html5-backend"
import { createRoot } from "react-dom/client"

const CARD = "card"
const BINS = ["Inbox", "Shipped", "Returned"]

function store(key: string, value: unknown) {
  ;(window as unknown as Record<string, unknown>)[key] = value
}

function Parcel({ id }: { id: string }) {
  const [, drag] = useDrag(() => ({ type: CARD, item: { id } }), [id])
  return (
    <div ref={(node) => void drag(node)} style={{ padding: 8, margin: 4, border: "1px solid #888", background: "white" }}>
      {id}
    </div>
  )
}

function Bin({ name, parcels, onDrop }: { name: string; parcels: string[]; onDrop: (id: string) => void }) {
  const [, drop] = useDrop(() => ({ accept: CARD, canDrop: () => name !== "Returned", drop: (item: { id: string }) => onDrop(item.id) }), [name, onDrop])
  return (
    <section ref={(node) => void drop(node)} style={{ width: 200, minHeight: 200, border: "1px solid #ccc", padding: 4 }}>
      <h3>{name}</h3>
      {parcels.map((id) => (
        <Parcel key={id} id={id} />
      ))}
    </section>
  )
}

function Parcels() {
  const [where, setWhere] = React.useState<Record<string, string>>({ "Parcel 12": "Inbox", "Parcel 40": "Inbox", "Parcel 7": "Shipped" })
  const move = React.useCallback(
    (bin: string) => (id: string) =>
      setWhere((now) => {
        const next = { ...now, [id]: bin }
        store("__parcels", next)
        return next
      }),
    []
  )
  return (
    <DndProvider backend={HTML5Backend}>
      <div style={{ display: "flex", gap: 12 }}>
        {BINS.map((bin) => (
          <Bin key={bin} name={bin} parcels={Object.keys(where).filter((id) => where[id] === bin)} onDrop={move(bin)} />
        ))}
      </div>
    </DndProvider>
  )
}

function Plain() {
  const [items, setItems] = React.useState(["Milk", "Bread", "Eggs", "Coffee"])
  const dragged = React.useRef<string | null>(null)
  return (
    <section>
      <h2>Shopping list</h2>
      <ul style={{ width: 240, padding: 0 }}>
        {items.map((id) => (
          <li
            key={id}
            draggable="true"
            style={{ padding: 8, margin: 4, border: "1px solid #888", listStyle: "none" }}
            onDragStart={(event) => {
              dragged.current = id
              event.dataTransfer.setData("text/plain", id)
              event.dataTransfer.effectAllowed = "move"
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              const from = event.dataTransfer.getData("text/plain")
              if (!from || from === id) return
              const next = items.filter((item) => item !== from)
              next.splice(next.indexOf(id) + (items.indexOf(from) < items.indexOf(id) ? 1 : 0), 0, from)
              setItems(next)
              store("__shopping", next)
            }}
          >
            {id}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function mount(el: HTMLElement) {
  createRoot(el).render(
    <main>
      <Parcels />
      <Plain />
    </main>
  )
}
