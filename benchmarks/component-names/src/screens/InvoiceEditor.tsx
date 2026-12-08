import { ActivityPanel } from "../components/ActivityPanel"
import { BillingDetails, ShippingDetails } from "../components/Addresses"
import { Attachments } from "../components/Attachments"
import { InvoiceHeader } from "../components/InvoiceHeader"
import { LineItems } from "../components/LineItems"
import { useInvoiceState } from "../store"

export function InvoiceEditorScreen() {
  const { invoice } = useInvoiceState()
  if (invoice.deleted) return <h1>Invoice deleted</h1>
  return (
    <div className="editor">
      <InvoiceHeader />
      <div className="columns">
        <div className="main">
          <Attachments />
          <LineItems />
          <div className="addresses">
            <BillingDetails />
            <ShippingDetails />
          </div>
        </div>
        <div className="side">
          <ActivityPanel />
        </div>
      </div>
    </div>
  )
}
