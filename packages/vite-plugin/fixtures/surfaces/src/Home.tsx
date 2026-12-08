import { Pill } from "./Pill"

export function Home() {
  return (
    <main>
      <h1>Home</h1>
      <p>
        <Pill label="New" /> <Pill label="Paid" tone="loud" />
      </p>
      <div data-agent-surface="notes" />
    </main>
  )
}
