import { useState } from "react"
import { addNote, deleteNote, type Note, useInvoiceState } from "../store"
import { Card } from "./Card"

function NoteItem({ note, onDelete }: { note: Note; onDelete: (id: string) => void }) {
  return (
    <div className="note">
      <div className="muted">
        {note.author} · {note.at}
      </div>
      <div>{note.text}</div>
      <button type="button" onClick={() => onDelete(note.id)}>
        Delete
      </button>
    </div>
  )
}

export function ActivityPanel() {
  const { events, notes } = useInvoiceState()
  const [draft, setDraft] = useState("")
  return (
    <Card title="Activity">
      {events.map((event) => (
        <div key={event.id} className="event">
          <span>{event.text}</span>
          <span className="muted">{event.at}</span>
        </div>
      ))}
      {notes.map((note) => (
        <NoteItem key={note.id} note={note} onDelete={deleteNote} />
      ))}
      <textarea aria-label="Add a note" value={draft} onChange={(event) => setDraft(event.target.value)} />
      <button
        type="button"
        disabled={!draft.trim()}
        onClick={() => {
          addNote(draft.trim())
          setDraft("")
        }}
      >
        Post note
      </button>
    </Card>
  )
}
