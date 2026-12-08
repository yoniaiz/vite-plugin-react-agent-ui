import type { ReactNode } from "react"

type ButtonProps = { children: ReactNode; onClick?: () => void; type?: "button" | "submit"; variant?: "primary" | "danger" | "plain" }

function Button({ children, onClick, type = "button", variant = "plain" }: ButtonProps) {
  return (
    <button type={type} className={`button ${variant}`} onClick={onClick}>
      {children}
    </button>
  )
}

function Stack({ children, gap = 8 }: { children: ReactNode; gap?: number }) {
  return <div style={{ display: "flex", flexDirection: "column", gap }}>{children}</div>
}

function Text({ children, weight = "normal" }: { children: ReactNode; weight?: "normal" | "bold" }) {
  return <p style={{ margin: 0, fontWeight: weight === "bold" ? 600 : 400 }}>{children}</p>
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export { Button, Card, Stack, Text }
