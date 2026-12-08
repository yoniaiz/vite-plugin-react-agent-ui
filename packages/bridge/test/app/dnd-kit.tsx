import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import * as React from "react"
import { createRoot } from "react-dom/client"

const COLUMNS = ["To do", "Doing", "Done", "Released"]
const pointerOnly = new URLSearchParams(location.search).get("sensors") === "pointer"

function store(key: string, value: unknown) {
  ;(window as unknown as Record<string, unknown>)[key] = value
}

const item = { padding: 8, margin: 4, border: "1px solid #888", background: "white", listStyle: "none" }

function SortableItem({ id }: { id: string }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id })
  return (
    <li ref={setNodeRef} style={{ ...item, transform: CSS.Transform.toString(transform), transition }} {...attributes} {...listeners}>
      {id}
    </li>
  )
}

function Card({ id, locked }: { id: string; locked: boolean }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id, disabled: locked })
  return (
    <div ref={setNodeRef} style={{ ...item, transform: CSS.Translate.toString(transform) }} {...attributes} {...listeners}>
      {id}
    </div>
  )
}

function Column({ name, cards, locked }: { name: string; cards: string[]; locked: string[] }) {
  const { setNodeRef } = useDroppable({ id: name })
  return (
    <section ref={setNodeRef} {...(name === "Released" ? { "data-agent-confirm": "Releasing needs a person." } : {})} style={{ width: 200, minHeight: 240, border: "1px solid #ccc", padding: 4 }}>
      <h3>{name}</h3>
      {cards.map((card) => (
        <Card key={card} id={card} locked={locked.includes(card)} />
      ))}
    </section>
  )
}

function Board() {
  const [priorities, setPriorities] = React.useState(["Update pricing page", "Answer support tickets", "Plan the offsite", "Fix login bug", "Review hiring pipeline"])
  const [cards, setCards] = React.useState<Record<string, string>>({ "Write docs": "To do", "Design logo": "To do", "Set up CI": "Doing", "Launch beta": "Done", "Pay invoices": "To do" })
  const keyboard = useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  const pointer = useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  const boardKeyboard = useSensor(KeyboardSensor)
  const sensors = useSensors(pointer, ...(pointerOnly ? [] : [keyboard]))
  const boardSensors = useSensors(pointer, ...(pointerOnly ? [] : [boardKeyboard]))

  const onSortEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const next = arrayMove(priorities, priorities.indexOf(String(active.id)), priorities.indexOf(String(over.id)))
    setPriorities(next)
    store("__priorities", next)
  }

  const onCardEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return
    const next = { ...cards, [String(active.id)]: String(over.id) }
    setCards(next)
    store("__cards", next)
  }

  return (
    <main>
      <h2>Priorities</h2>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onSortEnd}>
        <SortableContext items={priorities} strategy={verticalListSortingStrategy}>
          <ol style={{ width: 300, padding: 0 }}>
            {priorities.map((id) => (
              <SortableItem key={id} id={id} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <h2>Board</h2>
      <DndContext sensors={boardSensors} onDragEnd={onCardEnd}>
        <div style={{ display: "flex", gap: 12 }}>
          {COLUMNS.map((name) => (
            <Column key={name} name={name} cards={Object.keys(cards).filter((card) => cards[card] === name)} locked={["Pay invoices"]} />
          ))}
        </div>
      </DndContext>
    </main>
  )
}

export function mount(el: HTMLElement) {
  createRoot(el).render(<Board />)
}
