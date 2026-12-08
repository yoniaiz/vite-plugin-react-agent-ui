import { useEffect, useRef, useState } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "lists-feed"
const PAGE = 20
const TOTAL_POSTS = 200
const COMMENT_PAGE = 10
const TOTAL_COMMENTS = 80
const LOAD_MS = 500

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 4,
  patternName: "Virtualized lists and infinite scroll",
  library: "IntersectionObserver feed and a Load more button",
  title: "Community",
  summary: "A feed that loads 20 more posts when you scroll to its end (IntersectionObserver), and comments behind a Load more button.",
  cases: [
    { id: "infinite-scroll", library: "IntersectionObserver feed", task: "Like post #87.", check: (s) => same(s.liked, [87], "Liked posts") },
    { id: "load-more", library: "Load more button", task: "Report comment #45.", check: (s) => same(s.reported, [45], "Reported comments") },
  ],
}

function Feed() {
  const [count, setCount] = useState(PAGE)
  const [loading, setLoading] = useState(false)
  const [liked, setLiked] = useState<number[]>([])
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = end.current
    if (!node) return
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting || loading || count >= TOTAL_POSTS) return
      setLoading(true)
      setTimeout(() => {
        setCount((value) => Math.min(TOTAL_POSTS, value + PAGE))
        setLoading(false)
      }, LOAD_MS)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [count, loading])

  return (
    <div className="scroller" style={{ height: 380, overflow: "auto" }} aria-busy={loading}>
      <h2>Posts</h2>
      {Array.from({ length: count }, (_, index) => index + 1).map((id) => (
        <article key={id} className="list-row">
          <span className="grow">
            Post #{id}: notes from week {id}
          </span>
          <button
            className="outline"
            onClick={() => {
              const next = liked.includes(id) ? liked.filter((item) => item !== id) : [...liked, id]
              setLiked(next)
              lab.report(ID, { liked: next })
            }}
          >
            {liked.includes(id) ? "Unlike" : "Like"}
          </button>
        </article>
      ))}
      <div ref={end} style={{ minHeight: 1 }}>{loading ? "Loading…" : count >= TOTAL_POSTS ? "No more posts" : ""}</div>
    </div>
  )
}

function Comments() {
  const [count, setCount] = useState(COMMENT_PAGE)
  const [loading, setLoading] = useState(false)
  const [reported, setReported] = useState<number[]>([])

  return (
    <div>
      <h2>Comments</h2>
      {Array.from({ length: count }, (_, index) => index + 1).map((id) => (
        <div key={id} className="list-row">
          <span className="grow">Comment #{id}</span>
          {reported.includes(id) ? (
            <span>Reported</span>
          ) : (
            <button
              className="outline"
              onClick={() => {
                const next = [...reported, id]
                setReported(next)
                lab.report(ID, { reported: next })
              }}
            >
              Report
            </button>
          )}
        </div>
      ))}
      {count < TOTAL_COMMENTS ? (
        <button
          className="outline"
          disabled={loading}
          onClick={() => {
            setLoading(true)
            setTimeout(() => {
              setCount((value) => value + COMMENT_PAGE)
              setLoading(false)
            }, LOAD_MS)
          }}
        >
          {loading ? "Loading…" : "Load more"}
        </button>
      ) : null}
    </div>
  )
}

function ListsFeed() {
  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="two-columns">
        <Feed />
        <Comments />
      </div>
    </Screen>
  )
}

export { info, ListsFeed as Component }
