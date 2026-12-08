import * as React from "react"
import { createRoot } from "react-dom/client"

const invoices = ["Invoice 1042", "Invoice 1043"]
const tags = Array.from({ length: 45 }, (_, index) => `Tag ${index + 1}`)

function Fixture() {
  const [opened, setOpened] = React.useState<string[]>([])
  const [secrets, setSecrets] = React.useState({ password: "", card: "", code: "" })
  const [deleted, setDeleted] = React.useState(0)
  const [advanced, setAdvanced] = React.useState(false)
  const [apiKey, setApiKey] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const field = (key: keyof typeof secrets) => ({
    value: secrets[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setSecrets((current) => ({ ...current, [key]: event.target.value })),
  })

  return (
    <main className="screen">
      <h1>Fixture</h1>
      <ul>
        {invoices.map((invoice) => (
          <li key={invoice} className="row">
            <span>{invoice}</span>
            <button type="button" onClick={() => setOpened((list) => [...list, invoice])}>
              Open
            </button>
          </li>
        ))}
      </ul>
      <p data-testid="opened">{opened.join(",")}</p>
      <label className="field">
        Password
        <input type="password" {...field("password")} />
      </label>
      <label className="field">
        Card number
        <input autoComplete="cc-number" {...field("card")} />
      </label>
      <label className="field">
        Sign-in code
        <input autoComplete="one-time-code" {...field("code")} />
      </label>
      <button type="button" role="switch" aria-checked="false">
        Locked setting
      </button>
      <section aria-label="Danger zone" data-agent-confirm="Deletes the project for everyone.">
        <button type="button" onClick={() => setDeleted((count) => count + 1)}>
          Delete project
        </button>
        <button type="button" aria-expanded={advanced} onClick={() => setAdvanced((open) => !open)}>
          Advanced
        </button>
        {advanced && (
          <label>
            <input type="checkbox" /> Transfer ownership
          </label>
        )}
      </section>
      <p data-testid="deleted">{deleted}</p>
      <label className="field" data-agent-secret>
        API key
        <input value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
      </label>
      <ul>
        <li className="row">
          <span>Deploy key</span> <span data-agent-secret>dk-live-9876</span>
          <button type="button">Rotate</button>
        </li>
      </ul>
      <div data-agent-hidden>
        <label className="field">
          Internal notes
          <input value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <button type="button">Purge cache</button>
        <p>hidden-region-text</p>
      </div>
      <output data-testid="api-key">{apiKey}</output>
      <fieldset>
        <legend>Tags</legend>
        {tags.map((tag) => (
          <label key={tag}>
            <input type="checkbox" /> {tag}
          </label>
        ))}
      </fieldset>
      <output data-testid="secrets">{JSON.stringify(secrets)}</output>
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Fixture />)
}

export { mount }
