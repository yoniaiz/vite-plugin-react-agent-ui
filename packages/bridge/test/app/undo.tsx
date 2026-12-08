import * as React from "react"
import { createRoot } from "react-dom/client"

type Review = { id: number; name: string; status: "pending" | "rejected" }

type Notice = { id: number }

const HIDE_MS = 1_500
const START: Review[] = [
  { id: 1, name: "Ana Lima", status: "pending" },
  { id: 2, name: "Ben Ito", status: "pending" },
  { id: 3, name: "Cleo Park", status: "pending" },
]

const persistent = new URLSearchParams(location.search).get("toast") === "persistent"
const saved: Record<number, string> = {}
Object.assign(window, { __saved: saved })

function Reviews() {
  const [reviews, setReviews] = React.useState(START)
  const [notice, setNotice] = React.useState<Notice | null>(null)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const setStatus = (id: number, status: Review["status"]) =>
    setReviews((all) => all.map((review) => (review.id === id ? { ...review, status } : review)))

  const reject = (id: number) => {
    clearTimeout(timer.current)
    setStatus(id, "rejected")
    setNotice({ id })
    if (persistent) return
    timer.current = setTimeout(() => {
      saved[id] = "rejected"
      setNotice(null)
    }, HIDE_MS)
  }

  const undo = () => {
    clearTimeout(timer.current)
    if (notice) setStatus(notice.id, "pending")
    setNotice(null)
  }

  const content = notice && (
    <>
      Review rejected{" "}
      <button type="button" onClick={undo}>
        Undo
      </button>
    </>
  )

  return (
    <main>
      <h1>Reviews</h1>
      <ul>
        {reviews.map((review) => (
          <li key={review.id}>
            {review.name} <span>{review.status}</span>{" "}
            <button type="button" onClick={() => reject(review.id)}>
              Reject
            </button>
          </li>
        ))}
      </ul>
      {persistent ? (
        <section aria-live="polite" aria-label="Notifications">
          <ol>{content && <li data-sonner-toast="">{content}</li>}</ol>
        </section>
      ) : (
        content && <div role="alert">{content}</div>
      )}
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Reviews />)
}

export { mount }
