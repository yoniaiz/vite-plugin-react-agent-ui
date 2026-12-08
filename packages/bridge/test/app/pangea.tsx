import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd"
import * as React from "react"
import { createRoot } from "react-dom/client"

type Lists = Record<string, string[]>

const FROZEN = "Frozen"

function store(key: string, value: unknown) {
  ;(window as unknown as Record<string, unknown>)[key] = value
}

function Board() {
  const [lists, setLists] = React.useState<Lists>({
    Backlog: ["Login page", "Search", "Billing export"],
    Sprint: ["Onboarding email", "Dark mode"],
    [FROZEN]: ["Old dashboard"],
  })

  const onDragEnd = ({ source, destination, draggableId }: DropResult) => {
    if (!destination) return
    const next = { ...lists }
    const from = [...next[source.droppableId]]
    from.splice(source.index, 1)
    next[source.droppableId] = from
    const to = source.droppableId === destination.droppableId ? from : [...next[destination.droppableId]]
    to.splice(destination.index, 0, draggableId)
    next[destination.droppableId] = to
    setLists(next)
    store("__lists", next)
  }

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div style={{ display: "flex", gap: 16 }}>
        {Object.entries(lists).map(([name, items]) => (
          <section key={name} style={{ width: 200 }}>
            <h3>{name}</h3>
            <Droppable droppableId={name} isDropDisabled={name === FROZEN}>
              {(provided) => (
                <div ref={provided.innerRef} {...provided.droppableProps} style={{ minHeight: 200, border: "1px solid #ccc", padding: 4 }}>
                  {items.map((id, index) => (
                    <Draggable key={id} draggableId={id} index={index}>
                      {(drag) => (
                        <div ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps} style={{ padding: 8, margin: "0 0 4px", border: "1px solid #888", background: "white", ...drag.draggableProps.style }}>
                          {id}
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </section>
        ))}
      </div>
    </DragDropContext>
  )
}

export function mount(el: HTMLElement) {
  createRoot(el).render(<Board />)
}
