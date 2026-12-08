import { useState } from "react"
import { Button, Card, Stack, Text } from "./ui.tsx"

type Saved = { name: string; alerts: boolean; plan: string; deleted: boolean }

declare global {
  interface Window {
    __saved?: Saved
  }
}

const PLANS = ["Free", "Pro", "Team"]

function Settings() {
  const [name, setName] = useState("Maya")
  const [alerts, setAlerts] = useState(true)
  const [plan, setPlan] = useState("Free")
  const [saved, setSaved] = useState<Saved>({ name: "Maya", alerts: true, plan: "Free", deleted: false })

  const keep = (next: Saved) => {
    window.__saved = next
    setSaved(next)
  }

  return (
    <main className="settings">
      <Card title="Account">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            keep({ ...saved, name, alerts, plan })
          }}
        >
          <Stack>
            <label>
              Display name <input value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label>
              <input type="checkbox" checked={alerts} onChange={(event) => setAlerts(event.target.checked)} /> Email alerts
            </label>
            <label>
              Plan{" "}
              <select value={plan} onChange={(event) => setPlan(event.target.value)}>
                {PLANS.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="primary">
              Save
            </Button>
          </Stack>
        </form>
      </Card>
      <Card title="Danger zone">
        <div data-agent-confirm="Deletes the account for good.">
          <Button variant="danger" onClick={() => keep({ ...saved, deleted: true })}>
            Delete account
          </Button>
        </div>
      </Card>
      <Text weight="bold">Saved</Text>
      <output aria-label="Saved settings" data-testid="saved">
        {JSON.stringify(saved)}
      </output>
    </main>
  )
}

export { Settings }
