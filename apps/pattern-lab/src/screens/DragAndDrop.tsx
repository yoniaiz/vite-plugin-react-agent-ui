import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { useState } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "drag-and-drop"
const COLUMNS = ["To do", "In progress", "Done"]

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 7,
  patternName: "Drag and drop and reorder",
  library: "dnd-kit (core 6, sortable 10)",
  title: "Planning board",
  summary: "A dnd-kit sortable list with pointer and keyboard sensors, and a kanban board where cards move between columns. Measured only: task 31 fixes drag and drop.",
  cases: [
    {
      id: "sortable",
      library: "dnd-kit sortable",
      task: "Move Fix login bug to the top of the priorities.",
      check: (s) => same((s.priorities as string[] | undefined)?.[0], "Fix login bug", "First priority"),
    },
    {
      id: "kanban",
      library: "dnd-kit core, droppable columns",
      task: "Move the card Write docs to Done.",
      check: (s) => same((s.cards as Record<string, string> | undefined)?.["Write docs"], "Done", "Write docs' column"),
    },
  ],
}

function SortableItem({ id }: { id: string }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="drag-item" {...attributes} {...listeners}>
      {id}
    </li>
  )
}

function Card({ id }: { id: string }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id })
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform) }} className="drag-item" {...attributes} {...listeners}>
      {id}
    </div>
  )
}

function Column({ name, cards }: { name: string; cards: string[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: name })
  return (
    <section ref={setNodeRef} className="kanban-column" style={{ outline: isOver ? "2px solid #4c6ef5" : undefined }}>
      <h3>{name}</h3>
      {cards.map((card) => (
        <Card key={card} id={card} />
      ))}
    </section>
  )
}

function DragAndDrop() {
  const [priorities, setPriorities] = useState(["Update pricing page", "Answer support tickets", "Plan the offsite", "Fix login bug", "Review hiring pipeline"])
  const [cards, setCards] = useState<Record<string, string>>({ "Write docs": "To do", "Design logo": "To do", "Set up CI": "In progress", "Launch beta": "Done" })
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const boardSensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor))

  const onSortEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const next = arrayMove(priorities, priorities.indexOf(String(active.id)), priorities.indexOf(String(over.id)))
    setPriorities(next)
    lab.report(ID, { priorities: next })
  }

  const onCardEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return
    const next = { ...cards, [String(active.id)]: String(over.id) }
    setCards(next)
    lab.report(ID, { cards: next })
  }

  return (
    <Screen title={info.title} summary={info.summary}>
      <h2>Priorities</h2>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onSortEnd}>
        <SortableContext items={priorities} strategy={verticalListSortingStrategy}>
          <ol className="drag-list">
            {priorities.map((item) => (
              <SortableItem key={item} id={item} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <h2>Board</h2>
      <DndContext sensors={boardSensors} onDragEnd={onCardEnd}>
        <div className="kanban">
          {COLUMNS.map((name) => (
            <Column key={name} name={name} cards={Object.keys(cards).filter((card) => cards[card] === name)} />
          ))}
        </div>
      </DndContext>
    </Screen>
  )
}

export { info, DragAndDrop as Component }
