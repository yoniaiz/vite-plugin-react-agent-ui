import { useState } from "react"

function Composer({ onSend, onStop, busy }: { onSend(text: string): void; onStop(): void; busy: boolean }) {
  const [text, setText] = useState("")
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!text.trim()) return
        onSend(text)
        setText("")
      }}
    >
      <textarea aria-label="Message to the assistant" value={text} onChange={(event) => setText(event.target.value)} rows={3} cols={40} />
      <button type="submit">Send</button>
      <button type="button" onClick={onStop}>
        Stop
      </button>
      <span data-testid="status">{busy ? "busy" : "idle"}</span>
    </form>
  )
}

export { Composer }
