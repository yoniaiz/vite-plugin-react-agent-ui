import * as React from "react"
import { createRoot } from "react-dom/client"

const US_DATE = /^\d{2}\/\d{2}\/\d{4}$/

function Blur() {
  const [date, setDate] = React.useState("01/01/2017")
  const [draft, setDraft] = React.useState<string | null>(null)
  const [amount, setAmount] = React.useState("1.00")
  const [saved, setSaved] = React.useState("")
  return (
    <main>
      <label>
        Date{" "}
        <input
          value={draft ?? date}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (draft !== null && US_DATE.test(draft)) setDate(draft)
            setDraft(null)
          }}
        />
      </label>
      <label>
        Amount{" "}
        <input
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          onBlur={() => setAmount((value) => (Number.isFinite(Number(value)) ? Number(value).toFixed(2) : value))}
        />
      </label>
      <button type="button" onClick={() => setSaved(`${date} ${amount}`)}>
        Add
      </button>
      <output data-testid="saved">{saved}</output>
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Blur />)
}

export { mount }
