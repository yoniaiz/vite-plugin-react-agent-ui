import type { ReactNode } from "react"

export function Note({ tone, children }: { tone: "info" | "warning"; children: ReactNode }) {
  return <p data-tone={tone}>{children}</p>
}
