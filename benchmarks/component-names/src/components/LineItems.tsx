import { addLineItem, type LineItem, removeLineItem, updateLineItem, useInvoiceState } from "../store"
import { Card } from "./Card"

const money = (value: number) => `€${value.toLocaleString("en-US", { minimumFractionDigits: 2 })}`

function LineItemRow({
  item,
  onChange,
  onRemove,
}: {
  item: LineItem
  onChange: (id: string, change: Partial<LineItem>) => void
  onRemove: (id: string) => void
}) {
  return (
    <div className="line-item">
      <input aria-label="Description" value={item.description} onChange={(event) => onChange(item.id, { description: event.target.value })} />
      <input
        aria-label="Quantity"
        type="number"
        value={item.quantity}
        onChange={(event) => onChange(item.id, { quantity: Number(event.target.value) })}
      />
      <input
        aria-label="Unit price"
        type="number"
        value={item.unitPrice}
        onChange={(event) => onChange(item.id, { unitPrice: Number(event.target.value) })}
      />
      <span className="amount">{money(item.quantity * item.unitPrice)}</span>
      <button type="button" className="icon" aria-label="Remove" onClick={() => onRemove(item.id)}>
        ×
      </button>
    </div>
  )
}

export function LineItems() {
  const { lineItems } = useInvoiceState()
  const total = lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
  return (
    <Card title="Line items">
      <div className="line-item line-item-head muted">
        <span>Description</span>
        <span>Qty</span>
        <span>Unit price</span>
        <span>Amount</span>
        <span />
      </div>
      {lineItems.map((item) => (
        <LineItemRow key={item.id} item={item} onChange={updateLineItem} onRemove={removeLineItem} />
      ))}
      <div className="line-item-foot">
        <button type="button" onClick={addLineItem}>
          Add line item
        </button>
        <span className="amount">Total {money(total)}</span>
      </div>
    </Card>
  )
}
