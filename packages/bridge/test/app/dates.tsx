import * as React from "react"
import { createRoot } from "react-dom/client"

type Part = { key: string; label: string; digits: number; min: number; max: number; empty: string }

type Store = Record<string, unknown>

const DATE_PARTS: Part[] = [
  { key: "day", label: "Day", digits: 2, min: 1, max: 31, empty: "dd" },
  { key: "month", label: "Month", digits: 2, min: 1, max: 12, empty: "mm" },
  { key: "year", label: "Year", digits: 4, min: 1, max: 9999, empty: "yyyy" },
]
const TIME_PARTS: Part[] = [
  { key: "hour", label: "Hour", digits: 2, min: 1, max: 12, empty: "--" },
  { key: "minute", label: "Minute", digits: 2, min: 0, max: 59, empty: "--" },
]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const START_MONTH = { year: 2027, month: 0 }
const TIERS = ["Basic", "Pro"]

const store = window as unknown as Store
const pad = (value: number, size = 2) => String(value).padStart(size, "0")

function Segments({ label, parts, meridiem, onDone }: { label: string; parts: Part[]; meridiem?: boolean; onDone: (values: Record<string, number>, pm: boolean) => void }) {
  const [values, setValues] = React.useState<Record<string, number>>({})
  const [pm, setPm] = React.useState<boolean | null>(null)
  const typed = React.useRef("")
  const refs = React.useRef<(HTMLSpanElement | null)[]>([])
  const id = React.useId()
  const total = parts.length + (meridiem ? 1 : 0)

  const report = (next: Record<string, number>, period: boolean | null) => {
    if (parts.every((part) => next[part.key] !== undefined) && (!meridiem || period !== null)) onDone(next, period === true)
  }

  const key = (index: number) => (event: React.KeyboardEvent) => {
    if (index === parts.length) {
      const letter = event.key.toLowerCase()
      if (letter === "a" || letter === "p") {
        event.preventDefault()
        setPm(letter === "p")
        report(values, letter === "p")
      }
      return
    }
    const part = parts[index]
    if (!/^\d$/.test(event.key)) return
    event.preventDefault()
    typed.current += event.key
    const number = Number(typed.current)
    if (typed.current.length < part.digits) return
    typed.current = ""
    if (number < part.min || number > part.max) return
    const next = { ...values, [part.key]: number }
    setValues(next)
    report(next, pm)
    refs.current[index + 1]?.focus()
  }

  return (
    <div>
      <span id={id}>{label}</span>
      <div role="group" aria-labelledby={id}>
        {parts.map((part, index) => (
          <React.Fragment key={part.key}>
            <span
              ref={(el) => {
                refs.current[index] = el
              }}
              role="spinbutton"
              tabIndex={0}
              aria-label={part.label}
              aria-valuemin={part.min}
              aria-valuemax={part.max}
              {...(values[part.key] === undefined ? { "aria-valuetext": "Empty" } : { "aria-valuenow": values[part.key] })}
              onFocus={() => (typed.current = "")}
              onKeyDown={key(index)}
            >
              {values[part.key] === undefined ? part.empty : pad(values[part.key], part.digits)}
            </span>
            {index < total - 1 ? <span aria-hidden="true">{index === parts.length - 1 ? " " : parts === TIME_PARTS ? ":" : "/"}</span> : null}
          </React.Fragment>
        ))}
        {meridiem ? (
          <span
            ref={(el) => {
              refs.current[parts.length] = el
            }}
            role="spinbutton"
            tabIndex={0}
            aria-label="AM/PM"
            {...(pm === null ? { "aria-valuetext": "Empty" } : { "aria-valuenow": pm ? 1 : 0, "aria-valuetext": pm ? "PM" : "AM" })}
            onKeyDown={key(parts.length)}
          >
            {pm === null ? "--" : pm ? "PM" : "AM"}
          </span>
        ) : null}
      </div>
    </div>
  )
}

function CalendarButton() {
  const [open, setOpen] = React.useState(false)
  const [shown, setShown] = React.useState(START_MONTH)
  const [chosen, setChosen] = React.useState<number | null>(null)
  const [picked, setPicked] = React.useState<string | null>(null)
  const step = (by: number) => {
    const at = shown.year * 12 + shown.month + by
    setShown({ year: Math.floor(at / 12), month: at % 12 })
  }
  const days = new Date(shown.year, shown.month + 1, 0).getDate()
  const weeks = Array.from({ length: Math.ceil(days / 7) }, (_, week) => Array.from({ length: 7 }, (_, day) => week * 7 + day + 1).filter((day) => day <= days))
  const confirm = () => {
    if (chosen === null) return
    setPicked(`${MONTHS[shown.month]} ${chosen}, ${shown.year}`)
    store.__delivery = `${shown.year}-${pad(shown.month + 1)}-${pad(chosen)}`
    setOpen(false)
  }
  return (
    <div>
      <label htmlFor="delivery">Delivery</label>
      <button id="delivery" type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        {picked ?? "Pick a date"}
      </button>
      {open ? (
        <div role="dialog" aria-label="Pick a delivery day">
          <div>
            <button type="button" onClick={() => step(-1)}>
              ‹
            </button>
            <span>
              {MONTHS[shown.month]} {shown.year}
            </span>
            <button type="button" onClick={() => step(1)}>
              ›
            </button>
          </div>
          <table role="grid">
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0]}>
                  {week.map((day) => (
                    <td key={day}>
                      <button type="button" aria-pressed={chosen === day} onClick={() => setChosen(day)}>
                        {day}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={() => setOpen(false)}>
            Cancel
          </button>
          <button type="button" onClick={confirm}>
            OK
          </button>
        </div>
      ) : null}
    </div>
  )
}

function Native() {
  return (
    <div>
      <label>
        Due
        <input type="date" onChange={(event) => (store.__due = event.currentTarget.value)} />
      </label>
      <label>
        Remind at
        <input type="time" onChange={(event) => (store.__remind = event.currentTarget.value)} />
      </label>
    </div>
  )
}

function TinySelect() {
  const [open, setOpen] = React.useState(false)
  const [value, setValue] = React.useState<string | null>(null)
  return (
    <div>
      <label htmlFor="tier">Tier</label>
      <div onMouseDown={() => setOpen(!open)} style={{ border: "1px solid", padding: 4 }}>
        <span>{value ?? "Select..."}</span>
        <input id="tier" role="combobox" readOnly aria-readonly="true" aria-expanded={open} aria-controls="tiers" value="" style={{ width: 1, padding: 0, border: 0, opacity: 0, transform: "scale(.01)" }} />
      </div>
      {open ? (
        <div role="listbox" id="tiers">
          {TIERS.map((tier) => (
            <div
              key={tier}
              role="option"
              aria-selected={value === tier}
              onClick={() => {
                setValue(tier)
                store.__tier = tier
                setOpen(false)
              }}
            >
              {tier}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function Editor() {
  const [text, setText] = React.useState("old snippet")
  const all = React.useRef(false)
  const box = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = box.current
    if (!el) return
    const typed = (event: InputEvent) => {
      event.preventDefault()
      const data = event.data
      if (data && event.inputType === "insertText") setText((now) => now + data)
    }
    el.addEventListener("beforeinput", typed)
    return () => el.removeEventListener("beforeinput", typed)
  }, [])
  return (
    <div
      ref={box}
      role="textbox"
      aria-label="Snippet"
      contentEditable
      suppressContentEditableWarning
      onKeyDown={(event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a") {
          event.preventDefault()
          all.current = true
        }
      }}
      onPaste={(event) => {
        event.preventDefault()
        const pasted = event.clipboardData.getData("text/plain")
        setText((now) => (all.current ? pasted : now + pasted))
        all.current = false
        store.__snippet = pasted
      }}
    >
      {text}
    </div>
  )
}

function Dates() {
  return (
    <section aria-label="Dates">
      <Segments label="Starts on" parts={DATE_PARTS} onDone={(values) => (store.__date = `${pad(values.year, 4)}-${pad(values.month)}-${pad(values.day)}`)} />
      <Segments label="Wake up" parts={TIME_PARTS} meridiem onDone={(values, pm) => (store.__time = `${pad((values.hour % 12) + (pm ? 12 : 0))}:${pad(values.minute)}`)} />
      <CalendarButton />
      <Native />
      <TinySelect />
      <Editor />
    </section>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Dates />)
}

export { mount }
