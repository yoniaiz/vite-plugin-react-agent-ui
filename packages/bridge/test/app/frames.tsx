import * as React from "react"
import { createRoot } from "react-dom/client"

const PREFS = `<!doctype html><html><head><title>Email preferences</title></head><body>
<form id="form">
  <label><input type="checkbox" id="newsletter" /> Newsletter</label>
  <label><input type="checkbox" id="product" checked /> Product updates</label>
  <label>Reply-to <input id="reply" /></label>
  <button type="submit">Save preferences</button>
  <button type="button" id="copy">Copy address</button>
  <button type="button" id="all" data-agent-confirm="Unsubscribes this address from every list.">Unsubscribe from all</button>
  <div data-agent-hidden><button type="button" id="internal">Internal reset</button></div>
  <label data-agent-secret>Mail token <input id="token" value="tok-frame-555" /></label>
</form>
<script>
  document.getElementById("form").addEventListener("submit", (event) => {
    event.preventDefault()
    parent.__prefs = { newsletter: document.getElementById("newsletter").checked, reply: document.getElementById("reply").value }
  })
  document.getElementById("copy").addEventListener("click", () => navigator.clipboard.writeText("prefs@example.com"))
  document.getElementById("all").addEventListener("click", () => (parent.__unsubscribed = true))
  document.getElementById("internal").addEventListener("click", () => (parent.__internal = true))
</script>
</body></html>`

const CARD = `<!doctype html><html><head><title>Card details</title></head><body>
<form><label>Card number <input id="card" autocomplete="cc-number" /></label><button type="submit">Pay $20</button></form>
</body></html>`

const state: { rating?: number; posted?: string; deleted?: boolean; hiddenPressed?: boolean } = {}
Object.assign(window, { __shadow: state })

class StarRating extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    const root = this.attachShadow({ mode: "open" })
    root.innerHTML = `<div role="group" aria-label="Rating"></div>`
    const group = root.querySelector("div")!
    for (let star = 1; star <= 5; star++) {
      const button = document.createElement("button")
      button.textContent = "★"
      button.setAttribute("aria-label", `${star} star${star > 1 ? "s" : ""}`)
      button.setAttribute("aria-pressed", "false")
      button.addEventListener("click", () => {
        group.querySelectorAll("button").forEach((item, index) => item.setAttribute("aria-pressed", String(index < star)))
        state.rating = star
      })
      group.append(button)
    }
  }
}

class ReviewBox extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    const root = this.attachShadow({ mode: "open" })
    root.innerHTML = `<form>
      <label>Review title <input name="title" /></label>
      <label>Coupon code <input name="coupon" data-agent-secret value="SAVE-9876" /></label>
      <button type="submit">Post review</button>
      <button type="button" id="delete" data-agent-confirm="Deletes the review for everyone.">Delete review</button>
      <div data-agent-hidden><button type="button" id="moderate">Moderator tools</button></div>
    </form>`
    root.querySelector("form")!.addEventListener("submit", (event) => {
      event.preventDefault()
      state.posted = root.querySelector<HTMLInputElement>("input[name=title]")!.value
    })
    root.querySelector("#delete")!.addEventListener("click", () => (state.deleted = true))
    root.querySelector("#moderate")!.addEventListener("click", () => (state.hiddenPressed = true))
  }
}

class HiddenWidget extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    this.attachShadow({ mode: "open" }).innerHTML = `<button type="button">Wipe cache</button>`
  }
}

customElements.define("star-rating", StarRating)
customElements.define("review-box", ReviewBox)
customElements.define("hidden-widget", HiddenWidget)

function Frames() {
  const [prefsOpen, setPrefsOpen] = React.useState(true)
  React.useEffect(() => void Object.assign(window, { __showPrefs: setPrefsOpen }), [])
  return (
    <main>
      <h1>Review and billing</h1>
      <section>
        <h2>Your review</h2>
        {React.createElement("star-rating")}
        {React.createElement("review-box")}
        <div data-agent-hidden="">{React.createElement("hidden-widget")}</div>
        <button type="button" onClick={() => navigator.clipboard.writeText("https://example.com/review/42")}>
          Copy link
        </button>
      </section>
      {prefsOpen ? <iframe title="Email preferences" srcDoc={PREFS} style={{ width: 400, height: 220 }} /> : <p>Preferences closed</p>}
      <iframe title="Card details" srcDoc={CARD} sandbox="allow-scripts allow-forms" style={{ width: 400, height: 120 }} />
      <div data-agent-hidden="">
        <iframe title="Marked hidden" srcDoc={CARD} sandbox="" style={{ width: 400, height: 120 }} />
      </div>
      <iframe title="Aria hidden" srcDoc={CARD} sandbox="" aria-hidden="true" style={{ width: 400, height: 120 }} />
      <iframe title="Not displayed" srcDoc={CARD} sandbox="" style={{ display: "none" }} />
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Frames />)
}

export { mount }
