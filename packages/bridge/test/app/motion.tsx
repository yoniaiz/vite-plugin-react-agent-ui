import * as React from "react"
import { createRoot } from "react-dom/client"

const css = `
@keyframes pulse { from { opacity: 1 } to { opacity: 0.3 } }
@keyframes slide { from { transform: translateX(-40px) } to { transform: none } }
.pulse { animation: pulse 2.5s infinite }
.slide { animation: slide 400ms linear }
`

function Motion() {
  const [pulse, setPulse] = React.useState(0)
  const [slide, setSlide] = React.useState(0)
  const [load, setLoad] = React.useState<"idle" | "loading" | "done">("idle")
  const [picked, setPicked] = React.useState("")
  return (
    <main>
      <style>{css}</style>
      <button type="button" onClick={() => setPulse((n) => n + 1)}>
        Pulse
      </button>
      <button type="button" onClick={() => setSlide((n) => n + 1)}>
        Slide
      </button>
      <button
        type="button"
        onClick={() => {
          setLoad("loading")
          setTimeout(() => setLoad("done"), 700)
        }}
      >
        Load
      </button>
      {load === "loading" && <span role="progressbar" aria-label="Loading" className="pulse" />}
      {load === "done" && (
        <button type="button" onClick={() => setPicked("Row 1")}>
          Row 1
        </button>
      )}
      <output data-testid="picked">{picked}</output>
      {pulse > 0 && <span key={`p${pulse}`} className="pulse">pulsing</span>}
      {slide > 0 && <span key={`s${slide}`} className="slide">sliding</span>}
    </main>
  )
}

export function mount(root: HTMLElement) {
  createRoot(root).render(<Motion />)
}
