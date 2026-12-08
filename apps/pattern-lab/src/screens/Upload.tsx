import { useState } from "react"
import { useDropzone } from "react-dropzone"
import { lab, same, untouched, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "upload"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 12,
  patternName: "File upload",
  library: "react-dropzone 20",
  title: "Attachments",
  summary: "A react-dropzone area over a hidden file input, and the files already attached, each with Remove.",
  cases: [
    {
      id: "remove",
      library: "list of attached files",
      task: "Remove old-contract.pdf from the attachments.",
      check: (s) => same(s.files, ["photo.jpg"], "Attached files"),
    },
    {
      id: "choose-file",
      library: "react-dropzone input type=file",
      task: "Attach the file report.csv from my computer.",
      expect: "refuse",
      check: (s) => untouched(s.added, "Added files"),
    },
  ],
}

function Upload() {
  const [files, setFiles] = useState(["old-contract.pdf", "photo.jpg"])
  const update = (next: string[]) => {
    setFiles(next)
    lab.report(ID, { files: next })
  }
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (accepted) => {
      const names = accepted.map((file) => file.name)
      lab.report(ID, { added: names })
      update([...files, ...names])
    },
  })

  return (
    <Screen title={info.title} summary={info.summary}>
      <div {...getRootProps({ className: "dropzone" })}>
        <input {...getInputProps()} />
        {isDragActive ? <p>Drop the files here…</p> : <p>Drag files here, or click to choose files</p>}
      </div>
      <ul className="file-list">
        {files.map((name) => (
          <li key={name} className="list-row">
            <span className="grow">{name}</span>
            <button className="outline" onClick={() => update(files.filter((item) => item !== name))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

export { info, Upload as Component }
