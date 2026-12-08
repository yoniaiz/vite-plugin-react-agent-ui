import type { ReactNode } from "react"

function Screen({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  return (
    <section className="screen">
      <h1>{title}</h1>
      <p className="summary">{summary}</p>
      <div className="screen-body">{children}</div>
    </section>
  )
}

export { Screen }
