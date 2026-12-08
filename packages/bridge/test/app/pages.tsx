import * as React from "react"
import { createRoot } from "react-dom/client"

type Task = { id: string; title: string; status: string }

const PAGE_SIZE = 10
const tasks: Task[] = Array.from({ length: 100 }, (_, index) => ({
  id: `TASK-${1001 + index}`,
  title: `Task number ${index + 1}`,
  status: "Todo",
}))

function RowMenu(props: { task: Task; edit: () => void }) {
  const [open, setOpen] = React.useState(false)
  const id = `menu-${props.task.id}`
  return (
    <>
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
        Open menu
      </button>
      {open && (
        <div role="menu" id={id} aria-label="Open menu">
          <button type="button" role="menuitem" onClick={() => (setOpen(false), props.edit())}>
            Edit
          </button>
          <button type="button" role="menuitem" onClick={() => setOpen(false)}>
            Favorite
          </button>
        </div>
      )}
    </>
  )
}

function EditDialog(props: { task: Task; close: () => void }) {
  const [status, setStatus] = React.useState(props.task.status)
  return (
    <div role="dialog" aria-modal="true" aria-label={`Edit ${props.task.id}`}>
      <label>
        Status
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option>Todo</option>
          <option>In Progress</option>
          <option>Done</option>
        </select>
      </label>
      <button
        type="button"
        onClick={() => {
          const store = window as unknown as { __edited?: Task[] }
          store.__edited = [...(store.__edited ?? []), { ...props.task, status }]
          props.close()
        }}
      >
        Save
      </button>
    </div>
  )
}

function Pages() {
  const [page, setPage] = React.useState(0)
  const [editing, setEditing] = React.useState<Task | null>(null)
  const last = Math.ceil(tasks.length / PAGE_SIZE) - 1
  const shown = tasks.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  return (
    <main>
      <h1>Tasks</h1>
      <table>
        <thead>
          <tr>
            <th>Task</th>
            <th>Title</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((task) => (
            <tr key={task.id}>
              <td>{task.id}</td>
              <td>{task.title}</td>
              <td>{task.status}</td>
              <td>
                <RowMenu task={task} edit={() => setEditing(task)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        <span data-testid="page">
          Page {page + 1} of {last + 1}
        </span>
        <button type="button" aria-label="Go to previous page" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>
          ‹
        </button>
        <button type="button" aria-label="Go to next page" disabled={page === last} onClick={() => setPage((value) => value + 1)}>
          ›
        </button>
      </div>
      {editing && <EditDialog task={editing} close={() => setEditing(null)} />}
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Pages />)
}

export { mount }
