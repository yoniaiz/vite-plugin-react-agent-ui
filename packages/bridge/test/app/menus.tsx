import * as React from "react"
import { createRoot } from "react-dom/client"

type Point = { x: number; y: number }

const FILES = ["alpha.txt", "beta.txt", "gamma.txt"]
const FOLDERS = ["Archive", "Shared"]

function store(key: string, value: unknown) {
  ;(window as unknown as Record<string, unknown>)[key] = value
}

function Popup({ id, label, at, children }: { id: string; label: string; at?: Point; children: React.ReactNode }) {
  return (
    <div role="menu" id={id} aria-label={label} style={{ position: "fixed", left: at?.x ?? 300, top: at?.y ?? 200, background: "white", border: "1px solid #888", padding: 4, zIndex: 10 }}>
      {children}
    </div>
  )
}

function FileRow({ name, onMove }: { name: string; onMove: (folder: string) => void }) {
  const [open, setOpen] = React.useState(false)
  const [sub, setSub] = React.useState<"move" | "label" | null>(null)
  const [label, setLabel] = React.useState("")
  const close = () => {
    setOpen(false)
    setSub(null)
  }
  React.useEffect(() => {
    if (!open) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    document.addEventListener("keydown", escape)
    return () => document.removeEventListener("keydown", escape)
  }, [open])
  const menuId = `menu-${name}`
  return (
    <tr>
      <td>{name}</td>
      <td>{label}</td>
      <td>
        <button aria-haspopup="menu" aria-expanded={open} aria-controls={menuId} aria-label="More" onClick={() => setOpen(!open)}>
          ⋯
        </button>
        {open && (
          <Popup id={menuId} label="More">
            <div role="menuitem" tabIndex={-1} onClick={close}>
              Rename
            </div>
            <div role="menuitem" tabIndex={-1} aria-haspopup="menu" aria-expanded={sub === "move"} onPointerEnter={() => setSub("move")}>
              Move to
            </div>
            <div role="menuitem" tabIndex={-1} aria-haspopup="menu" aria-expanded={sub === "label"} onClick={() => setSub(sub === "label" ? null : "label")}>
              Label
            </div>
            {sub === "move" && (
              <Popup id={`${menuId}-move`} label="Move to" at={{ x: 420, y: 220 }}>
                {FOLDERS.map((folder) => (
                  <div
                    key={folder}
                    role="menuitem"
                    tabIndex={-1}
                    onClick={() => {
                      onMove(folder)
                      close()
                    }}
                  >
                    {folder}
                  </div>
                ))}
                <div role="menuitem" tabIndex={-1} onClick={close}>
                  Nowhere
                </div>
              </Popup>
            )}
            {sub === "label" && (
              <Popup id={`${menuId}-label`} label="Label" at={{ x: 420, y: 260 }}>
                <div
                  role="menuitem"
                  tabIndex={-1}
                  onClick={() => {
                    store("__labelled", name)
                    setLabel("Urgent")
                    close()
                  }}
                >
                  Urgent
                </div>
              </Popup>
            )}
          </Popup>
        )}
      </td>
    </tr>
  )
}

function Files() {
  const [folders, setFolders] = React.useState<Record<string, string>>({})
  return (
    <section>
      <h2>Files</h2>
      <table>
        <tbody>
          {FILES.map((name) => (
            <FileRow
              key={name}
              name={name}
              onMove={(folder) => {
                const next = { ...folders, [name]: folder }
                setFolders(next)
                store("__moved", next)
              }}
            />
          ))}
        </tbody>
      </table>
      <p>{Object.entries(folders).map(([name, folder]) => `${name} in ${folder}`).join(", ")}</p>
    </section>
  )
}

function Notes() {
  const [menu, setMenu] = React.useState<{ note: string; at: Point } | null>(null)
  const [copies, setCopies] = React.useState<string[]>([])
  const notes = ["Groceries", "Roadmap"]
  React.useEffect(() => {
    if (!menu) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null)
    }
    document.addEventListener("keydown", escape)
    return () => document.removeEventListener("keydown", escape)
  }, [menu])
  return (
    <section>
      <h2>Notes</h2>
      <ul>
        {notes.map((note) => (
          <li
            key={note}
            onContextMenu={(event) => {
              event.preventDefault()
              setMenu({ note, at: { x: event.clientX, y: event.clientY } })
            }}
          >
            {note} note
          </li>
        ))}
      </ul>
      <p>{copies.length ? `Copies: ${copies.join(", ")}` : "No copies"}</p>
      {menu && (
        <Popup id="note-menu" label="" at={menu.at}>
          <div
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              const next = [...copies, menu.note]
              setCopies(next)
              store("__copied", next)
              setMenu(null)
            }}
          >
            Duplicate
          </div>
          <div role="menuitem" tabIndex={-1} onClick={() => setMenu(null)}>
            Delete
          </div>
        </Popup>
      )}
    </section>
  )
}

function People() {
  const [hovered, setHovered] = React.useState<string | null>(null)
  const [pinned, setPinned] = React.useState<string[]>([])
  return (
    <section>
      <h2>People</h2>
      <ul>
        {["Ada Lovelace", "Alan Turing"].map((name) => (
          <li key={name} onMouseEnter={() => setHovered(name)} onMouseLeave={() => setHovered(null)}>
            <span>{name}</span>
            <span>{pinned.includes(name) ? "Pinned" : "Member"}</span>
            {hovered === name && (
              <button
                onClick={() => {
                  const next = [...pinned, name]
                  setPinned(next)
                  store("__pinned", next)
                }}
              >
                Pin
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Shared() {
  return (
    <section>
      <h2>Shared</h2>
      <style>{".css-hover .only-on-hover { display: none } .css-hover:hover .only-on-hover { display: inline-block }"}</style>
      <ul>
        <li className="css-hover">
          <span>report.pdf</span>
          <button className="only-on-hover" onClick={() => store("__shared", "report.pdf")}>
            Share
          </button>
        </li>
      </ul>
    </section>
  )
}

function Palette() {
  const [open, setOpen] = React.useState(false)
  const [dark, setDark] = React.useState(false)
  React.useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((value) => !value)
      }
      if (event.key === "Escape") setOpen(false)
      if (event.key === "D" && event.shiftKey && event.altKey) {
        setDark((value) => !value)
        store("__dark", true)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])
  return (
    <section>
      <h2>Theme</h2>
      <p>Theme: {dark ? "dark" : "light"}</p>
      <p>
        Press <kbd>⌘</kbd> <kbd>K</kbd> for commands.
      </p>
      <button aria-keyshortcuts="Alt+Shift+D" onClick={() => setDark(!dark)}>
        Switch theme
      </button>
      <input aria-label="Theme name" />
      <button data-agent-confirm="Resets every theme." onClick={() => store("__reset", true)}>
        Reset themes
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Commands">
          <button
            onClick={() => {
              setDark(true)
              store("__dark", true)
              setOpen(false)
            }}
          >
            Dark mode
          </button>
        </div>
      )}
    </section>
  )
}

function App() {
  return (
    <main>
      <h1>Menus and keys</h1>
      <Files />
      <Notes />
      <People />
      <Shared />
      <Palette />
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<App />)
}

export { mount }
