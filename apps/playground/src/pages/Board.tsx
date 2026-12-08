import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd"
import { Card, Group, Paper, Stack, Text, Title } from "@mantine/core"
import { Page } from "../Page.tsx"
import { useStore, type Board as BoardState, type Column } from "../store.ts"

const COLUMNS: Column[] = ["To do", "Doing", "Done"]
const PRIORITIES = "priorities"

function moved<T>(list: T[], from: number, to: number) {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function Board() {
  const board = useStore((state) => state.board)
  const priorities = useStore((state) => state.priorities)
  const setBoard = useStore((state) => state.setBoard)
  const setPriorities = useStore((state) => state.setPriorities)

  const onDragEnd = ({ source, destination }: DropResult) => {
    if (!destination) return
    if (source.droppableId === PRIORITIES) {
      setPriorities(moved(priorities, source.index, destination.index))
      return
    }
    const from = source.droppableId as Column
    const to = destination.droppableId as Column
    const next: BoardState = { ...board, [from]: [...board[from]] }
    const [card] = next[from].splice(source.index, 1)
    next[to] = from === to ? next[from] : [...board[to]]
    next[to].splice(destination.index, 0, card)
    setBoard(next)
  }

  return (
    <Page
      page="board"
      title="Drag and drop"
      description="A board of cards in three columns and a list of priorities, both made with @hello-pangea/dnd as its docs show. Drag with the mouse, or focus a card and use space and the arrow keys."
    >
      <DragDropContext onDragEnd={onDragEnd}>
        <Group align="flex-start" grow data-testid="board">
          {COLUMNS.map((column) => (
            <Paper key={column} withBorder radius="md" p="sm" bg="var(--mantine-color-gray-0)">
              <Title order={4} mb="xs">
                {column}
              </Title>
              <Droppable droppableId={column}>
                {(provided) => (
                  <Stack gap="xs" mih={160} ref={provided.innerRef} {...provided.droppableProps} data-testid={`column-${column}`}>
                    {board[column].map((card, index) => (
                      <Draggable key={card} draggableId={card} index={index}>
                        {(drag) => (
                          <Card ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps} withBorder padding="xs" radius="sm">
                            <Text size="sm">{card}</Text>
                          </Card>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </Stack>
                )}
              </Droppable>
            </Paper>
          ))}
        </Group>
        <Paper withBorder radius="md" p="sm">
          <Title order={4} mb="xs">
            Priorities
          </Title>
          <Droppable droppableId={PRIORITIES}>
            {(provided) => (
              <Stack gap={4} ref={provided.innerRef} {...provided.droppableProps} data-testid="priorities">
                {priorities.map((item, index) => (
                  <Draggable key={item} draggableId={item} index={index}>
                    {(drag) => (
                      <Card ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps} withBorder padding="xs" radius="sm">
                        <Text size="sm">
                          {index + 1}. {item}
                        </Text>
                      </Card>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </Stack>
            )}
          </Droppable>
        </Paper>
      </DragDropContext>
    </Page>
  )
}

export { Board }
