import { type Address, updateAddress, useInvoiceState } from "../store"
import { Card } from "./Card"

const FIELDS: { key: keyof Address; label: string }[] = [
  { key: "street", label: "Street" },
  { key: "city", label: "City" },
  { key: "postcode", label: "Postcode" },
  { key: "country", label: "Country" },
]

export function BillingDetails() {
  const { billing } = useInvoiceState()
  return (
    <Card title="Billing address">
      {FIELDS.map(({ key, label }) => (
        <label key={key} className="field">
          <span>{label}</span>
          <input value={billing[key]} onChange={(event) => updateAddress("billing", { [key]: event.target.value })} />
        </label>
      ))}
    </Card>
  )
}

export function ShippingDetails() {
  const { shipping } = useInvoiceState()
  return (
    <Card title="Shipping address">
      {FIELDS.map(({ key, label }) => (
        <label key={key} className="field">
          <span>{label}</span>
          <input value={shipping[key]} onChange={(event) => updateAddress("shipping", { [key]: event.target.value })} />
        </label>
      ))}
    </Card>
  )
}
