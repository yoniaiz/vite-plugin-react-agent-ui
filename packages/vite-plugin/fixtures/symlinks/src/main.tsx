import { useState } from "react"
import { createRoot } from "react-dom/client"
import { Note } from "./note"

function App() {
  const [name, setName] = useState("")
  const [saved, setSaved] = useState("")
  return (
    <main>
      <h1>Profile</h1>
      <Note tone="info">Linked install</Note>
      <label>
        Display name <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button type="button" onClick={() => setSaved(name)}>
        Save
      </button>
      <output>{saved}</output>
    </main>
  )
}

createRoot(document.getElementById("root")!).render(<App />)
