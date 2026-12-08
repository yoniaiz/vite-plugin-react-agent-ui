import * as React from "react"
import { createRoot } from "react-dom/client"

function Notes() {
  const [rows, setRows] = React.useState<string[]>([])
  const [draft, setDraft] = React.useState(false)
  return (
    <main>
      <button type="button">Help</button>
      <section data-agent-note="The register lists transactions; dates are typed as MM/DD/YYYY.">
        <h2>Register</h2>
        <div data-agent-note="Add New opens a draft row; save it with the row's Add button.">
          <button type="button" onClick={() => setDraft(true)}>
            Add New
          </button>
          {draft && (
            <div>
              <label>
                Date <input aria-description="Month first, like 01/31/2017" defaultValue="01/01/2017" />
              </label>
              <label>
                Amount <input aria-describedby="amount-help" />
              </label>
              <span id="amount-help">Use a dot for cents</span>
              <button type="button" onClick={() => (setRows((list) => [...list, "row"]), setDraft(false))}>
                Add
              </button>
            </div>
          )}
        </div>
        <output data-testid="rows">{rows.length}</output>
      </section>
      <div data-agent-hidden="" data-agent-note="Never shown to the agent.">
        <button type="button">Secret thing</button>
      </div>
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Notes />)
}

export { mount }
