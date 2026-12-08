import * as React from "react"
import { createRoot } from "react-dom/client"
import { type ApprovalRequest, getAgentUI } from "vite-plugin-react-agent-ui/client"

type Probe = Window & { __bridgeAtStart?: boolean; __asked?: ApprovalRequest[] }

const probe = window as Probe
probe.__bridgeAtStart = getAgentUI() !== undefined

if (new URLSearchParams(location.search).has("approve")) {
  probe.__asked = []
  getAgentUI()?.setApprover((request) => {
    probe.__asked!.push(request)
    return true
  })
}

function App() {
  const [name, setName] = React.useState("Apollo")
  const [plan, setPlan] = React.useState("Free")
  const [alerts, setAlerts] = React.useState(false)
  const [saved, setSaved] = React.useState("")
  return (
    <main>
      <label>
        Project name <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        Plan
        <select value={plan} onChange={(event) => setPlan(event.target.value)}>
          <option>Free</option>
          <option>Team</option>
        </select>
      </label>
      <label>
        <input type="checkbox" checked={alerts} onChange={(event) => setAlerts(event.target.checked)} /> Alerts
      </label>
      <button type="button" onClick={() => setSaved(JSON.stringify({ name, plan, alerts }))}>
        Save
      </button>
      <output data-testid="saved">{saved}</output>
    </main>
  )
}

createRoot(document.getElementById("root")!).render(<App />)
document.body.dataset.mounted = ""
