import { useState } from "react"
import { DeleteIcon } from "./icons"

export function Orders() {
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  return (
    <main>
      <h1>Orders</h1>
      <label>
        Customer name <input name="customer" />
      </label>
      <input name="discount_code" />
      <button type="button" onClick={() => setOpen(false)}>
        <DeleteIcon />
      </button>
      <div className="filters" onClick={() => setOpen(!open)}>
        Filters
      </div>
      {open ? <p>Filters are open</p> : null}
      <button type="button" onClick={() => setAdding(true)}>
        New order
      </button>
      {adding ? (
        <div role="dialog" aria-label="New order">
          <input name="quantity" />
        </div>
      ) : null}
    </main>
  )
}
