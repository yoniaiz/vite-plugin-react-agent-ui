import { useVirtualizer } from "@tanstack/react-virtual"
import { useRef, useState } from "react"
import { manyNames } from "../data/people.ts"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "lists-tanstack-virtual"
const CONTACTS = manyNames(1500).map((name, index) => ({ name, email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`, index }))
const TARGET = CONTACTS[1234].name

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 4,
  patternName: "Virtualized lists and infinite scroll",
  library: "TanStack Virtual 3",
  title: "Contacts",
  summary: "1,500 contacts in a TanStack Virtual list: only the rows in view are in the page.",
  cases: [{ id: "unrendered-row", library: "TanStack Virtual list", task: `Star the contact ${TARGET}.`, check: (s) => same(s.starred, [TARGET], "Starred contacts") }],
}

function ListsTanStackVirtual() {
  const parent = useRef<HTMLDivElement>(null)
  const [starred, setStarred] = useState<string[]>([])
  const virtualizer = useVirtualizer({ count: CONTACTS.length, getScrollElement: () => parent.current, estimateSize: () => 44, overscan: 5 })

  const toggle = (name: string) => {
    const next = starred.includes(name) ? starred.filter((item) => item !== name) : [...starred, name]
    setStarred(next)
    lab.report(ID, { starred: next })
  }

  return (
    <Screen title={info.title} summary={info.summary}>
      <div ref={parent} className="scroller" style={{ height: 440, overflow: "auto" }}>
        <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
          {virtualizer.getVirtualItems().map((item) => {
            const contact = CONTACTS[item.index]
            return (
              <div key={item.key} className="list-row" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: item.size, transform: `translateY(${item.start}px)` }}>
                <span className="grow">{contact.name}</span>
                <span className="muted">{contact.email}</span>
                <button className="outline" onClick={() => toggle(contact.name)}>
                  {starred.includes(contact.name) ? "Unstar" : "Star"}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </Screen>
  )
}

export { info, ListsTanStackVirtual as Component }
