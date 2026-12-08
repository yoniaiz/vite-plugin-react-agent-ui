import { useState } from "react"
import { deleteInvoice, useInvoiceState } from "../store"

export function InvoiceHeader() {
  const { invoice } = useInvoiceState()
  const [confirming, setConfirming] = useState(false)

  return (
    <header className="invoice-header">
      <div>
        <h1>{invoice.number}</h1>
        <div className="muted">{invoice.customer}</div>
      </div>
      <button type="button" className="danger" onClick={() => setConfirming(true)}>
        Delete
      </button>
      {confirming && (
        <div role="dialog" aria-modal="true" aria-label="Delete invoice" className="dialog">
          <p>
            Delete {invoice.number} for {invoice.customer}? This can't be undone.
          </p>
          <button type="button" onClick={() => setConfirming(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => {
              deleteInvoice()
              setConfirming(false)
            }}
          >
            Delete invoice
          </button>
        </div>
      )}
    </header>
  )
}
