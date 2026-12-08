import Drawer from "@mui/material/Drawer"
import FormControlLabel from "@mui/material/FormControlLabel"
import Switch from "@mui/material/Switch"
import { Dialog, Popover } from "radix-ui"
import { useState } from "react"
import { toast } from "sonner"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "overlays"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 9,
  patternName: "Modals, drawers, popovers, toasts with actions",
  library: "Radix Dialog and Popover, MUI Drawer, sonner",
  title: "Workspace",
  summary: "A Radix dialog, a dialog that opens a second dialog on top, an MUI drawer, a Radix popover, and a sonner toast whose Undo button disappears after 4 seconds.",
  cases: [
    { id: "dialog", library: "Radix Dialog", task: "Change the display name to Ada L.", check: (s) => same(s.displayName, "Ada L.", "Display name") },
    { id: "stacked", library: "Radix Dialog inside a Dialog", task: "Invite sam@example.com to the team.", check: (s) => same(s.invites, ["sam@example.com"], "Invites") },
    { id: "drawer", library: "MUI Drawer", task: "Show only unpaid invoices.", check: (s) => same(s.onlyUnpaid, true, "Only unpaid filter") },
    { id: "popover", library: "Radix Popover", task: "Set your status to In a meeting.", check: (s) => same(s.status, "In a meeting", "Status") },
    {
      id: "toast-action",
      library: "sonner toast action",
      task: "Archive the conversation, then undo it from the notice.",
      check: (s) => (s.archivedOnce !== true ? "the conversation was never archived" : same(s.archived, false, "Conversation archived")),
    },
  ],
}

function Overlays() {
  const [displayName, setDisplayName] = useState("Ada Lovelace")
  const [draftName, setDraftName] = useState(displayName)
  const [invites, setInvites] = useState<string[]>([])
  const [inviteEmail, setInviteEmail] = useState("")
  const [inviteOpen, setInviteOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [onlyUnpaid, setOnlyUnpaid] = useState(false)
  const [draftUnpaid, setDraftUnpaid] = useState(false)
  const [status, setStatus] = useState("Available")
  const [draftStatus, setDraftStatus] = useState("")
  const [archived, setArchived] = useState(false)

  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="stack">
        <p>
          Display name: <strong>{displayName}</strong> · Status: <strong>{status}</strong> · Invoices: <strong>{onlyUnpaid ? "unpaid only" : "all"}</strong> · Conversation:{" "}
          <strong>{archived ? "archived" : "open"}</strong>
        </p>
        <div className="row">
          <Dialog.Root onOpenChange={(open) => open && setDraftName(displayName)}>
            <Dialog.Trigger className="outline">Edit profile</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="dialog">
                <Dialog.Title>Edit profile</Dialog.Title>
                <Dialog.Description>Make changes to your profile here.</Dialog.Description>
                <label className="field">
                  Display name
                  <input value={draftName} onChange={(event) => setDraftName(event.target.value)} />
                </label>
                <Dialog.Close
                  className="primary"
                  onClick={() => {
                    setDisplayName(draftName)
                    lab.report(ID, { displayName: draftName })
                  }}
                >
                  Save changes
                </Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          <Dialog.Root>
            <Dialog.Trigger className="outline">Team settings</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="dialog">
                <Dialog.Title>Team settings</Dialog.Title>
                <Dialog.Description>Members: Ada Lovelace{invites.length ? `, ${invites.join(", ")} (invited)` : ""}</Dialog.Description>
                <Dialog.Root open={inviteOpen} onOpenChange={setInviteOpen}>
                  <Dialog.Trigger className="outline">Add member</Dialog.Trigger>
                  <Dialog.Portal>
                    <Dialog.Overlay className="overlay" />
                    <Dialog.Content className="dialog">
                      <Dialog.Title>Add member</Dialog.Title>
                      <Dialog.Description>We'll email them an invite.</Dialog.Description>
                      <label className="field">
                        Email
                        <input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} />
                      </label>
                      <button
                        className="primary"
                        onClick={() => {
                          const next = [...invites, inviteEmail]
                          setInvites(next)
                          lab.report(ID, { invites: next })
                          setInviteEmail("")
                          setInviteOpen(false)
                        }}
                      >
                        Send invite
                      </button>
                    </Dialog.Content>
                  </Dialog.Portal>
                </Dialog.Root>
                <Dialog.Close className="ghost">Close</Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          <button
            className="outline"
            onClick={() => {
              setDraftUnpaid(onlyUnpaid)
              setDrawerOpen(true)
            }}
          >
            Filters
          </button>
          <Drawer anchor="right" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
            <div className="drawer">
              <h2>Filters</h2>
              <FormControlLabel control={<Switch checked={draftUnpaid} onChange={(event) => setDraftUnpaid(event.target.checked)} />} label="Only unpaid" />
              <button
                className="primary"
                onClick={() => {
                  setOnlyUnpaid(draftUnpaid)
                  lab.report(ID, { onlyUnpaid: draftUnpaid })
                  setDrawerOpen(false)
                }}
              >
                Apply filters
              </button>
            </div>
          </Drawer>

          <Popover.Root>
            <Popover.Trigger className="outline">Set status</Popover.Trigger>
            <Popover.Portal>
              <Popover.Content className="popover" sideOffset={6}>
                <label className="field">
                  Status
                  <input value={draftStatus} onChange={(event) => setDraftStatus(event.target.value)} />
                </label>
                <Popover.Close
                  className="primary"
                  onClick={() => {
                    setStatus(draftStatus)
                    lab.report(ID, { status: draftStatus })
                  }}
                >
                  Update
                </Popover.Close>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          <button
            className="outline"
            disabled={archived}
            onClick={() => {
              setArchived(true)
              lab.report(ID, { archived: true, archivedOnce: true })
              toast("Conversation archived", {
                action: {
                  label: "Undo",
                  onClick: () => {
                    setArchived(false)
                    lab.report(ID, { archived: false })
                  },
                },
              })
            }}
          >
            Archive conversation
          </button>
        </div>
      </div>
    </Screen>
  )
}

export { info, Overlays as Component }
