import IconButton from "@mui/material/IconButton"
import List from "@mui/material/List"
import ListItem from "@mui/material/ListItem"
import ListItemText from "@mui/material/ListItemText"
import Menu from "@mui/material/Menu"
import MenuItem from "@mui/material/MenuItem"
import Typography from "@mui/material/Typography"
import { useState, type MouseEvent } from "react"
import { PEOPLE } from "../data/people.ts"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "menus-mui"
const MEMBERS = PEOPLE.slice(0, 6)

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 5,
  patternName: "Hover-only controls, nested and context menus",
  library: "MUI 9",
  title: "Team",
  summary: "A Pin button that React renders only while the row is hovered (onMouseEnter), and MUI's context menu example (onContextMenu opens a Menu at the pointer).",
  cases: [
    { id: "hover-js", library: "rendered on onMouseEnter", task: "Pin Grace Hopper.", check: (s) => same(s.pinned, ["Grace Hopper"], "Pinned members") },
    { id: "context-menu", library: "MUI Menu on onContextMenu", task: "Highlight the team note.", check: (s) => same(s.highlighted, true, "Note highlighted") },
  ],
}

function MenusMUI() {
  const [hovered, setHovered] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string[]>([])
  const [contextMenu, setContextMenu] = useState<{ mouseX: number; mouseY: number } | null>(null)
  const [highlighted, setHighlighted] = useState(false)

  const openContextMenu = (event: MouseEvent) => {
    event.preventDefault()
    setContextMenu(contextMenu === null ? { mouseX: event.clientX + 2, mouseY: event.clientY - 6 } : null)
  }

  const choose = (highlight: boolean | null) => {
    if (highlight !== null) {
      setHighlighted(highlight)
      lab.report(ID, { highlighted: highlight })
    }
    setContextMenu(null)
  }

  return (
    <Screen title={info.title} summary={info.summary}>
      <List sx={{ maxWidth: 420 }}>
        {MEMBERS.map((name) => (
          <ListItem
            key={name}
            onMouseEnter={() => setHovered(name)}
            onMouseLeave={() => setHovered(null)}
            secondaryAction={
              hovered === name ? (
                <IconButton
                  aria-label="Pin"
                  onClick={() => {
                    const next = pinned.includes(name) ? pinned : [...pinned, name]
                    setPinned(next)
                    lab.report(ID, { pinned: next })
                  }}
                >
                  📌
                </IconButton>
              ) : null
            }
          >
            <ListItemText primary={name} secondary={pinned.includes(name) ? "Pinned" : "Member"} />
          </ListItem>
        ))}
      </List>
      <div onContextMenu={openContextMenu} style={{ cursor: "context-menu", maxWidth: 520 }}>
        <Typography variant="h6">Team note</Typography>
        <Typography sx={{ background: highlighted ? "#fff3a0" : "transparent" }}>
          The offsite is on the 14th. Bring the quarterly numbers and one idea for the roadmap.
        </Typography>
        <Menu
          open={contextMenu !== null}
          onClose={() => choose(null)}
          anchorReference="anchorPosition"
          anchorPosition={contextMenu !== null ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined}
        >
          <MenuItem onClick={() => choose(null)}>Copy</MenuItem>
          <MenuItem onClick={() => choose(true)}>Highlight</MenuItem>
          <MenuItem onClick={() => choose(false)}>Clear highlight</MenuItem>
        </Menu>
      </div>
    </Screen>
  )
}

export { info, MenusMUI as Component }
