import * as React from "react"
import { createRoot } from "react-dom/client"

const reviews = Array.from({ length: 16 }, (_, i) => ({ id: i + 1, text: `Review ${i + 1} by customer ${i + 1}` }))
const tools = Array.from({ length: 40 }, (_, i) => `Tool ${i + 1}`)
const contacts = ["Ada Byron", "Margaret Lopez", "Grace Hopper", "Alan Turing"]

function Contacts() {
  const [starred, setStarred] = React.useState<string[]>([])
  return (
    <section aria-label="Contacts">
      {contacts.map((name) => (
        <div key={name} className="contact-row" style={{ display: "flex", gap: 8 }}>
          <span>{name}</span>
          <span>{`${name.split(" ")[0].toLowerCase()}@example.com`}</span>
          <button type="button" onClick={() => setStarred((list) => (list.includes(name) ? list.filter((item) => item !== name) : [...list, name]))}>
            {starred.includes(name) ? "Unstar" : "Star"}
          </button>
        </div>
      ))}
    </section>
  )
}

function Lists() {
  const [checked, setChecked] = React.useState<number[]>([])
  const [price, setPrice] = React.useState("12")
  const [kept, setKept] = React.useState("")
  const toggle = (id: number) => setChecked((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]))
  return (
    <main style={{ padding: 4 }}>
      <nav>
        {tools.map((tool) => (
          <button key={tool} type="button">
            {tool}
          </button>
        ))}
      </nav>
      <Contacts />
      <section aria-label="Rule">
        <button type="button">payee</button>
        <label>
          Payee <input data-testid="payee" value={kept} onChange={(event) => setKept(event.target.value)} />
        </label>
        <label>
          Price <input type="number" step="0.01" value={price} onChange={(event) => setPrice(event.target.value === "" ? "" : String(Number(event.target.value)))} />
        </label>
      </section>
      <table>
        <thead>
          <tr>
            <th>
              <input
                type="checkbox"
                aria-label="Select all"
                checked={checked.length === reviews.length}
                onChange={() => setChecked(checked.length === reviews.length ? [] : reviews.map((review) => review.id))}
              />
            </th>
            <th>Review</th>
          </tr>
        </thead>
        <tbody>
          {reviews.map((review) => (
            <tr key={review.id} style={{ height: 120 }}>
              <td>
                <input type="checkbox" checked={checked.includes(review.id)} onChange={() => toggle(review.id)} />
              </td>
              <td>{review.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <output data-testid="checked">{checked.sort((a, b) => a - b).join(",")}</output>
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Lists />)
}

export { mount }
