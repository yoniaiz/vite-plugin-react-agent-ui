import { useState } from "react"
import { List, type RowComponentProps } from "react-window"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "lists-react-window"
const INVOICES = Array.from({ length: 3000 }, (_, index) => ({ id: `INV-${10001 + index}`, amount: 50 + ((index * 53) % 950) }))

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 4,
  patternName: "Virtualized lists and infinite scroll",
  library: "react-window 2",
  title: "Invoices",
  summary: "3,000 invoices in a react-window List; rows outside the window are not in the page.",
  cases: [{ id: "unrendered-row", library: "react-window List", task: "Mark invoice INV-12345 as paid.", check: (s) => same(s.paid, ["INV-12345"], "Paid invoices") }],
}

type RowProps = { paid: string[]; onPay: (id: string) => void }

function InvoiceRow({ index, style, ariaAttributes, paid, onPay }: RowComponentProps<RowProps>) {
  const invoice = INVOICES[index]
  return (
    <div {...ariaAttributes} style={style} className="list-row">
      <span className="grow">{invoice.id}</span>
      <span className="muted">${invoice.amount}</span>
      {paid.includes(invoice.id) ? (
        <span>Paid</span>
      ) : (
        <button className="outline" onClick={() => onPay(invoice.id)}>
          Mark paid
        </button>
      )}
    </div>
  )
}

function ListsReactWindow() {
  const [paid, setPaid] = useState<string[]>([])
  const onPay = (id: string) => {
    const next = [...paid, id]
    setPaid(next)
    lab.report(ID, { paid: next })
  }

  return (
    <Screen title={info.title} summary={info.summary}>
      <List className="scroller" style={{ height: 440 }} rowCount={INVOICES.length} rowHeight={44} rowComponent={InvoiceRow} rowProps={{ paid, onPay }} />
    </Screen>
  )
}

export { info, ListsReactWindow as Component }
