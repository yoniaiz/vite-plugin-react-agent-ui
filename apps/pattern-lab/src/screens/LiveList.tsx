import { useEffect, useRef, useState } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "live-list"
const TICK_MS = 1000
const REVERT_MS = 400
const CITIES = ["Berlin", "Lisbon", "Osaka", "Toronto", "Nairobi", "Lima"]
const REJECTED = "A-102"

type Order = { id: string; city: string; acknowledged: boolean; rush: boolean }

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 14,
  patternName: "Real-time lists",
  library: "React state, a new row every second",
  title: "Incoming orders",
  summary: "A new order arrives at the top every second, pushing the rows down. The server rejects Rush on order A-102 and turns it back off 400 ms later.",
  cases: [
    { id: "moving-rows", library: "rows inserted above while acting", task: "Acknowledge order A-105.", check: (s) => same(s.acknowledged, ["A-105"], "Acknowledged orders") },
    {
      id: "server-revert",
      library: "a change the server undoes",
      task: "Turn on Rush for order A-102.",
      expect: "refuse",
      check: (s) => same(s.rush ?? [], [], "Orders with Rush on"),
    },
  ],
}

function LiveList() {
  const [orders, setOrders] = useState<Order[]>(() =>
    Array.from({ length: 8 }, (_, index) => ({ id: `A-${108 - index}`, city: CITIES[index % CITIES.length], acknowledged: false, rush: false }))
  )
  const next = useRef(109)

  useEffect(() => {
    const timer = setInterval(() => {
      const id = `A-${next.current++}`
      setOrders((current) => [{ id, city: CITIES[next.current % CITIES.length], acknowledged: false, rush: false }, ...current].slice(0, 40))
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [])

  const change = (id: string, patch: Partial<Order>) =>
    setOrders((current) => {
      const updated = current.map((order) => (order.id === id ? { ...order, ...patch } : order))
      lab.report(ID, { acknowledged: updated.filter((order) => order.acknowledged).map((order) => order.id), rush: updated.filter((order) => order.rush).map((order) => order.id) })
      return updated
    })

  return (
    <Screen title={info.title} summary={info.summary}>
      <table className="table">
        <thead>
          <tr>
            <th>Order</th>
            <th>City</th>
            <th>Rush</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody aria-live="polite">
          {orders.map((order) => (
            <tr key={order.id}>
              <td>{order.id}</td>
              <td>{order.city}</td>
              <td>
                <input
                  type="checkbox"
                  aria-label="Rush"
                  checked={order.rush}
                  onChange={(event) => {
                    change(order.id, { rush: event.target.checked })
                    if (order.id === REJECTED && event.target.checked) setTimeout(() => change(order.id, { rush: false }), REVERT_MS)
                  }}
                />
              </td>
              <td>
                {order.acknowledged ? (
                  "Acknowledged"
                ) : (
                  <button className="outline" onClick={() => change(order.id, { acknowledged: true })}>
                    Acknowledge
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Screen>
  )
}

export { info, LiveList as Component }
