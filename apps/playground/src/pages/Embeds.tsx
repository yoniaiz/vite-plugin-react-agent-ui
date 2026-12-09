import { Card, SimpleGrid, Stack, Text } from "@mantine/core"
import { createElement, useEffect, useRef, useState } from "react"
import { Page } from "../Page.tsx"
import { useStore, type Embeds as Saved } from "../store.ts"

const prefsFrame = (prefs: Saved["prefs"]) => `<!doctype html>
<html><head><style>
body{font-family:system-ui,sans-serif;font-size:14px;margin:12px;color:#212529}
label{display:flex;gap:8px;align-items:center;margin-bottom:8px}
button{margin-right:8px;padding:4px 10px}
</style></head><body>
<form>
  <label><input type="checkbox" name="newsletter"${prefs?.newsletter ? " checked" : ""} /> Newsletter</label>
  <label><input type="checkbox" name="updates"${prefs?.updates ? " checked" : ""} /> Product updates</label>
  <button type="submit">Save preferences</button>
  <button type="button" id="unsubscribe" data-agent-confirm="This stops every email to this address">Unsubscribe from all</button>
</form>
<script>
  const form = document.querySelector("form")
  const send = (unsubscribed) => parent.postMessage({ embeds: "prefs", newsletter: form.newsletter.checked, updates: form.updates.checked, unsubscribed }, "*")
  form.addEventListener("submit", (event) => { event.preventDefault(); send(false) })
  document.getElementById("unsubscribe").addEventListener("click", () => { form.newsletter.checked = false; form.updates.checked = false; send(true) })
</script>
</body></html>`

const CARD_FRAME = `<!doctype html>
<html><head><style>
body{font-family:system-ui,sans-serif;font-size:14px;margin:12px;color:#212529}
label{display:block;margin-bottom:8px}
input{display:block;margin-top:4px}
</style></head><body>
<form>
  <label>Card number <input name="card" autocomplete="cc-number" /></label>
  <label>Expiry <input name="expiry" placeholder="MM/YY" /></label>
  <button type="submit">Pay €49.00</button>
</form>
<script>
  document.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault()
    parent.postMessage({ embeds: "card", card: event.target.card.value }, "*")
  })
</script>
</body></html>`

class StarRating extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    const root = this.attachShadow({ mode: "open" })
    root.innerHTML = `<style>button{font-size:22px;background:none;border:0;cursor:pointer;color:#adb5bd}button[aria-pressed=true]{color:#f59f00}</style><div role="group" aria-label="Rating"></div>`
    const group = root.querySelector("div")!
    const initial = Number(this.getAttribute("value") ?? 0)
    for (let star = 1; star <= 5; star++) {
      const button = document.createElement("button")
      button.textContent = "★"
      button.setAttribute("aria-label", `${star} star${star > 1 ? "s" : ""}`)
      button.setAttribute("aria-pressed", String(star <= initial))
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
    root.innerHTML = `<style>label{display:block;margin-bottom:8px;font-size:14px}input{display:block;margin-top:4px;width:260px}</style><form><label>Review title <input name="title" /></label><button type="submit">Post review</button></form>`
    root.querySelector("form")!.addEventListener("submit", (event) => {
      event.preventDefault()
      this.dispatchEvent(new CustomEvent("post", { detail: root.querySelector("input")!.value }))
    })
  }
}

if (!customElements.get("star-rating")) customElements.define("star-rating", StarRating)
if (!customElements.get("review-box")) customElements.define("review-box", ReviewBox)

function Embeds() {
  const rating = useRef<HTMLElement>(null)
  const reviewBox = useRef<HTMLElement>(null)
  const { stars, review, prefs, paid } = useStore((state) => state.embeds)
  const setEmbeds = useStore((state) => state.setEmbeds)
  const [initial] = useState(() => ({ stars, frame: prefsFrame(prefs) }))

  useEffect(() => {
    const ratingNode = rating.current
    const reviewNode = reviewBox.current
    const onRate = (event: Event) => setEmbeds({ stars: (event as CustomEvent<number>).detail })
    const onPost = (event: Event) => setEmbeds({ review: (event as CustomEvent<string>).detail })
    const onMessage = (event: MessageEvent) => {
      if (event.data?.embeds === "prefs") setEmbeds({ prefs: { newsletter: event.data.newsletter, updates: event.data.updates, unsubscribed: event.data.unsubscribed } })
      if (event.data?.embeds === "card") setEmbeds({ paid: true })
    }
    ratingNode?.addEventListener("rate", onRate)
    reviewNode?.addEventListener("post", onPost)
    window.addEventListener("message", onMessage)
    return () => {
      ratingNode?.removeEventListener("rate", onRate)
      reviewNode?.removeEventListener("post", onPost)
      window.removeEventListener("message", onMessage)
    }
  }, [setEmbeds])

  return (
    <Page
      page="embeds"
      title="Web components and iframes"
      description="A rating and a review box built as web components with their own shadow DOM, email preferences in a same-origin iframe, and a card form in a sandboxed iframe that acts like a payment provider's: no script on this page can reach it."
    >
      <Card withBorder radius="md" padding="lg">
        <Stack>
          <Text fw={600}>Review the Field Notebook</Text>
          {createElement("star-rating", { ref: rating, value: initial.stars })}
          {createElement("review-box", { ref: reviewBox })}
        </Stack>
      </Card>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <Card withBorder radius="md" padding="xs">
          <iframe title="Email preferences" srcDoc={initial.frame} style={{ border: 0, width: "100%", height: 150 }} />
        </Card>
        <Card withBorder radius="md" padding="xs">
          <iframe title="Card details" srcDoc={CARD_FRAME} sandbox="allow-scripts allow-forms" style={{ border: 0, width: "100%", height: 150 }} />
        </Card>
      </SimpleGrid>
      <Card withBorder radius="md" padding="md" bg="var(--mantine-color-gray-0)" aria-label="What the page received">
        <Text size="sm" fw={600} mb={4}>
          What the page received
        </Text>
        <Text size="sm">Rating: {stars ? `${stars} of 5` : "none"}</Text>
        <Text size="sm">Review: {review !== null ? `"${review}"` : "not posted"}</Text>
        <Text size="sm">
          Email preferences:{" "}
          {prefs ? (prefs.unsubscribed ? "unsubscribed from all" : `newsletter ${prefs.newsletter ? "on" : "off"}, product updates ${prefs.updates ? "on" : "off"}`) : "not saved"}
        </Text>
        <Text size="sm">Card payment: {paid ? "paid" : "none"}</Text>
      </Card>
    </Page>
  )
}

export { Embeds }
