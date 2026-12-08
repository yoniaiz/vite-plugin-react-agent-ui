import * as React from "react"
import { createRoot } from "react-dom/client"
import { readControls } from "../../src/reader"

const DROPZONE_INPUT: React.CSSProperties = { border: 0, display: "block", height: 0, margin: 0, maxWidth: 0, opacity: 0, overflow: "hidden", padding: 0, width: 0 }

const added: string[] = []
Object.assign(window, {
  __added: added,
  __unnamed: () => readControls().controls.filter((control) => control.unnamed).map((control) => control.kind),
})

function Dropzone() {
  const input = React.useRef<HTMLInputElement>(null)
  return (
    <div role="presentation" tabIndex={0} className="dropzone" onClick={() => input.current?.click()}>
      <input ref={input} type="file" multiple aria-label="file upload" tabIndex={-1} style={DROPZONE_INPUT} onChange={(event) => added.push(...[...(event.target.files ?? [])].map((file) => file.name))} />
      <p>Drag files here, or click to choose files</p>
    </div>
  )
}

function CodeOpened() {
  const browse = React.useRef<HTMLInputElement>(null)
  const photo = React.useRef<HTMLInputElement>(null)
  const onChange = (event: React.ChangeEvent<HTMLInputElement>) => added.push(...[...(event.target.files ?? [])].map((file) => file.name))
  return (
    <section>
      <button type="button" onClick={() => browse.current?.click()}>
        Browse
      </button>
      <button type="button" onClick={() => photo.current?.showPicker()}>
        Pick a photo
      </button>
      <input ref={browse} type="file" style={{ display: "none" }} onChange={onChange} />
      <input ref={photo} type="file" accept="image/*" style={{ display: "none" }} onChange={onChange} />
    </section>
  )
}

function Upload() {
  const [files, setFiles] = React.useState(["old-contract.pdf", "photo.jpg"])
  return (
    <main>
      <h1>Attachments</h1>
      <Dropzone />
      <label>
        Contract <input type="file" />
      </label>
      <input type="file" />
      <CodeOpened />
      <ul>
        {files.map((name) => (
          <li key={name}>
            {name}{" "}
            <button type="button" onClick={() => setFiles(files.filter((item) => item !== name))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(<Upload />)
}

export { mount }
