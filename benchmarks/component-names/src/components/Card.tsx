import type { ReactNode } from "react"

export function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">{title}</div>
        {action}
      </div>
      <div className="card-body">{children}</div>
    </div>
  )
}
