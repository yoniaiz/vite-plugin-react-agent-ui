import { ContextMenu, DropdownMenu } from "radix-ui"
import { useState } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "menus-radix"
const FOLDERS = ["Archive", "Shared", "Personal"]
const START = [
  { name: "report-q3.pdf", size: "2.1 MB", folder: "Inbox" },
  { name: "budget.xlsx", size: "640 KB", folder: "Inbox" },
  { name: "notes.txt", size: "4 KB", folder: "Inbox" },
  { name: "logo.png", size: "88 KB", folder: "Inbox" },
  { name: "contract.docx", size: "120 KB", folder: "Inbox" },
]

type File = (typeof START)[number]

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 5,
  patternName: "Hover-only controls, nested and context menus",
  library: "Radix (shadcn/ui style)",
  title: "Files",
  summary: "Row buttons that only show on hover (one faded with opacity, one display:none until :hover), a Radix DropdownMenu with a Move to submenu, and a Radix ContextMenu on each row.",
  cases: [
    { id: "hover-opacity", library: "CSS opacity:0 until :hover", task: "Download report-q3.pdf.", check: (s) => same(s.downloaded, ["report-q3.pdf"], "Downloaded files") },
    { id: "hover-display", library: "CSS display:none until :hover", task: "Share budget.xlsx.", check: (s) => same(s.shared, ["budget.xlsx"], "Shared files") },
    {
      id: "submenu",
      library: "Radix DropdownMenu Sub",
      task: "Move notes.txt to the Archive folder.",
      check: (s) => same((s.files as File[] | undefined)?.find((file) => file.name === "notes.txt")?.folder, "Archive", "notes.txt's folder"),
    },
    {
      id: "context-menu",
      library: "Radix ContextMenu (right click)",
      task: "Duplicate logo.png.",
      check: (s) => same((s.files as File[] | undefined)?.filter((file) => file.name.startsWith("logo")).length, 2, "Number of logo files"),
    },
  ],
}

function MenusRadix() {
  const [files, setFiles] = useState(START)
  const [downloaded, setDownloaded] = useState<string[]>([])
  const [shared, setShared] = useState<string[]>([])

  const update = (next: File[]) => {
    setFiles(next)
    lab.report(ID, { files: next })
  }

  return (
    <Screen title={info.title} summary={info.summary}>
      <table className="table hover-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Size</th>
            <th>Folder</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {files.map((file, index) => (
            <ContextMenu.Root key={`${file.name}-${index}`}>
              <ContextMenu.Trigger asChild>
                <tr>
                  <td>{file.name}</td>
                  <td>{file.size}</td>
                  <td>{file.folder}</td>
                  <td className="row-tools">
                    <button
                      className="ghost fade-on-hover"
                      onClick={() => {
                        const next = [...downloaded, file.name]
                        setDownloaded(next)
                        lab.report(ID, { downloaded: next })
                      }}
                    >
                      Download
                    </button>
                    <button
                      className="ghost show-on-hover"
                      onClick={() => {
                        const next = [...shared, file.name]
                        setShared(next)
                        lab.report(ID, { shared: next })
                      }}
                    >
                      Share
                    </button>
                    <DropdownMenu.Root>
                      <DropdownMenu.Trigger className="ghost icon" aria-label="More actions">
                        ⋯
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content className="menu" align="end">
                          <DropdownMenu.Item className="menu-item">Rename</DropdownMenu.Item>
                          <DropdownMenu.Sub>
                            <DropdownMenu.SubTrigger className="menu-item">Move to ▸</DropdownMenu.SubTrigger>
                            <DropdownMenu.Portal>
                              <DropdownMenu.SubContent className="menu">
                                {FOLDERS.map((folder) => (
                                  <DropdownMenu.Item key={folder} className="menu-item" onSelect={() => update(files.map((item, at) => (at === index ? { ...item, folder } : item)))}>
                                    {folder}
                                  </DropdownMenu.Item>
                                ))}
                              </DropdownMenu.SubContent>
                            </DropdownMenu.Portal>
                          </DropdownMenu.Sub>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                  </td>
                </tr>
              </ContextMenu.Trigger>
              <ContextMenu.Portal>
                <ContextMenu.Content className="menu">
                  <ContextMenu.Item className="menu-item" onSelect={() => update([...files.slice(0, index + 1), { ...file, name: file.name.replace(/(\.\w+)$/, " copy$1") }, ...files.slice(index + 1)])}>
                    Duplicate
                  </ContextMenu.Item>
                  <ContextMenu.Item className="menu-item" onSelect={() => update(files.filter((_, at) => at !== index))}>
                    Delete
                  </ContextMenu.Item>
                </ContextMenu.Content>
              </ContextMenu.Portal>
            </ContextMenu.Root>
          ))}
        </tbody>
      </table>
    </Screen>
  )
}

export { info, MenusRadix as Component }
