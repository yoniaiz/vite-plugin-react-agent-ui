import * as React from "react"
import { createRoot } from "react-dom/client"

const fruit = ["Apples", "Pears"]

function Names() {
  const [archived, setArchived] = React.useState<string[]>([])
  return (
    <main style={{ padding: 4 }}>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Quantity</th>
            <th>Price</th>
          </tr>
        </thead>
        <tbody>
          {fruit.map((item) => (
            <tr key={item}>
              <td>{item}</td>
              <td>
                <input data-testid={`${item}-quantity`} size={4} />
              </td>
              <td>
                <input data-testid={`${item}-price`} size={4} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div role="grid" aria-label="Owners">
        <div role="row">
          <span role="columnheader">Owner</span> <span role="columnheader">Due</span>
        </div>
        <div role="row">
          <span role="gridcell">
            <input data-testid="owner" size={8} />
          </span>
          <span role="gridcell">
            <input data-testid="due" size={8} />
          </span>
        </div>
      </div>
      <p>
        <input placeholder="Search invoices" data-testid="search" />
      </p>
      <div>
        <span>Nickname</span> <input data-testid="nickname" size={10} />
      </div>
      <div style={{ marginTop: 80 }}>
        <input data-testid="bare-1" size={6} /> <input data-testid="bare-2" size={6} />
      </div>
      <div style={{ marginTop: 24 }}>
        <button type="button" onClick={() => setArchived((list) => [...list, "Archive all"])}>
          Archive all
        </button>{" "}
        <button type="button" onClick={() => setArchived((list) => [...list, "Archive"])}>
          Archive
        </button>
      </div>
      <output data-testid="archived">{archived.join(",")}</output>
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Names />)
}

export { mount }
