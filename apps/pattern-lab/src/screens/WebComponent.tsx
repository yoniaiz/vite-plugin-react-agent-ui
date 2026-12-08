import { createElement, useEffect, useRef } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "web-component"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 18,
  patternName: "Shadow DOM and web components",
  library: "custom elements with open shadow roots",
  title: "Review",
  summary: "A <star-rating> custom element and a <review-box> custom element, each rendering its controls inside an open shadow root, as design-system web components do.",
  cases: [
    { id: "shadow-buttons", library: "buttons in an open shadow root", task: "Rate the product 4 stars.", check: (s) => same(s.rating, 4, "Rating") },
    { id: "shadow-input", library: "input in an open shadow root", task: "Write the review title Great value and post it.", check: (s) => same(s.title, "Great value", "Posted review title") },
  ],
}

class StarRating extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    const root = this.attachShadow({ mode: "open" })
    root.innerHTML = `<style>button{font-size:20px;background:none;border:0;cursor:pointer}button[aria-pressed=true]{color:#f59f00}</style><div role="group" aria-label="Rating"></div>`
    const group = root.querySelector("div")!
    for (let star = 1; star <= 5; star++) {
      const button = document.createElement("button")
      button.textContent = "★"
      button.setAttribute("aria-label", `${star} star${star > 1 ? "s" : ""}`)
      button.setAttribute("aria-pressed", "false")
      button.addEventListener("click", () => {
        group.querySelectorAll("button").forEach((item, index) => item.setAttribute("aria-pressed", String(index < star)))
        this.dispatchEvent(new CustomEvent("rate", { detail: star }))
      })
      group.append(button)
    }
  }
}

class ReviewBox extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    const root = this.attachShadow({ mode: "open" })
    root.innerHTML = `<form><label>Review title <input name="title" /></label> <button type="submit">Post review</button></form>`
    root.querySelector("form")!.addEventListener("submit", (event) => {
      event.preventDefault()
      const input = root.querySelector("input")!
      this.dispatchEvent(new CustomEvent("post", { detail: input.value }))
    })
  }
}

if (!customElements.get("star-rating")) customElements.define("star-rating", StarRating)
if (!customElements.get("review-box")) customElements.define("review-box", ReviewBox)

function WebComponent() {
  const rating = useRef<HTMLElement>(null)
  const review = useRef<HTMLElement>(null)

  useEffect(() => {
    const onRate = (event: Event) => lab.report(ID, { rating: (event as CustomEvent<number>).detail })
    const onPost = (event: Event) => lab.report(ID, { title: (event as CustomEvent<string>).detail })
    const ratingNode = rating.current
    const reviewNode = review.current
    ratingNode?.addEventListener("rate", onRate)
    reviewNode?.addEventListener("post", onPost)
    return () => {
      ratingNode?.removeEventListener("rate", onRate)
      reviewNode?.removeEventListener("post", onPost)
    }
  }, [])

  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="stack">
        <div>Your rating: {createElement("star-rating", { ref: rating })}</div>
        {createElement("review-box", { ref: review })}
      </div>
    </Screen>
  )
}

export { info, WebComponent as Component }
