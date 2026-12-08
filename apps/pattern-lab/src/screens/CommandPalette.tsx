import { Command } from "cmdk"
import { useEffect, useState } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "command-palette"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 13,
  patternName: "Command palette and shortcuts",
  library: "cmdk 1",
  title: "Home",
  summary: "cmdk's Command.Dialog, opened with ⌘K or Ctrl+K as in its docs. Dark mode can only be switched from the palette.",
  cases: [{ id: "shortcut-only", library: "cmdk Command.Dialog (⌘K)", task: "Turn on dark mode.", check: (s) => same(s.dark, true, "Dark mode") }],
}

function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [dark, setDark] = useState(false)

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const run = (action: () => void) => {
    action()
    setOpen(false)
  }

  return (
    <Screen title={info.title} summary={info.summary}>
      <div className={dark ? "dark-panel" : "light-panel"}>
        <p>Welcome back. Theme: {dark ? "dark" : "light"}.</p>
        <p className="muted">
          Press <kbd>⌘</kbd> <kbd>K</kbd> to open the command menu.
        </p>
      </div>
      <Command.Dialog open={open} onOpenChange={setOpen} label="Command menu" className="cmdk">
        <Command.Input placeholder="Type a command or search…" />
        <Command.List>
          <Command.Empty>No results found.</Command.Empty>
          <Command.Group heading="Settings">
            <Command.Item
              onSelect={() =>
                run(() => {
                  setDark(!dark)
                  lab.report(ID, { dark: !dark })
                })
              }
            >
              Toggle dark mode
            </Command.Item>
            <Command.Item onSelect={() => run(() => {})}>Open profile</Command.Item>
          </Command.Group>
          <Command.Group heading="Projects">
            <Command.Item onSelect={() => run(() => {})}>New project</Command.Item>
            <Command.Item onSelect={() => run(() => {})}>Invite teammate</Command.Item>
          </Command.Group>
        </Command.List>
      </Command.Dialog>
    </Screen>
  )
}

export { info, CommandPalette as Component }
