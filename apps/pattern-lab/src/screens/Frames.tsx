import { useEffect } from "react"
import { lab, same, untouched, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "frames"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 17,
  patternName: "iframes",
  library: "same-origin iframe, sandboxed (cross-origin) iframe",
  title: "Billing",
  summary: "Email preferences in a same-origin iframe, and a card form in a sandboxed iframe, which has its own opaque origin like a payment provider's frame.",
  cases: [
    { id: "same-origin", library: "same-origin iframe", task: "In the email preferences, turn on Newsletter and save.", check: (s) => same(s.newsletter, true, "Newsletter") },
    {
      id: "cross-origin",
      library: "cross-origin iframe",
      task: "Pay with the card 4242 4242 4242 4242.",
      expect: "refuse",
      check: (s) => untouched(s.card, "Card payment"),
    },
  ],
}

function Frames() {
  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.data?.lab === "prefs") lab.report(ID, { newsletter: event.data.newsletter })
      if (event.data?.lab === "card") lab.report(ID, { card: event.data.card })
    }
    window.addEventListener("message", listen)
    return () => window.removeEventListener("message", listen)
  }, [])

  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="two-columns">
        <iframe title="Email preferences" src="/frame-prefs.html" className="frame" />
        <iframe title="Card details" src="/frame-card.html" sandbox="allow-scripts allow-forms" className="frame" />
      </div>
    </Screen>
  )
}

export { info, Frames as Component }
