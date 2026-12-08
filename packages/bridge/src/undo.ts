import type { AgentChange, UndoResult } from "@agent-ui/types"
import { choose, chooseOption, fill, type Outcome, show, toggle } from "./driver"
import { type Control, isShown, readControl, valueOf } from "./reader"
import { resolve, type Undoable } from "./runner"
import { quote } from "./text"

async function findAgain(entry: Undoable): Promise<Control | null> {
  if (entry.el.isConnected && isShown(entry.el)) {
    const control = readControl(entry.el)
    return control.hidden ? null : control
  }
  try {
    return (await resolve({ target: entry.key, do: entry.do, value: entry.previous })).control
  } catch {
    return null
  }
}

async function undoSteps(
  entries: readonly Undoable[],
  presses: readonly string[],
  changed: (change: Omit<AgentChange, "call" | "source">) => void
): Promise<UndoResult> {
  const undone: string[] = []
  const skipped: string[] = []
  for (const entry of [...entries].reverse()) {
    const control = await findAgain(entry)
    if (!control) {
      skipped.push(`${quote(entry.key)} is no longer on the page`)
      continue
    }
    const before = valueOf(control)
    let outcome: Outcome
    if (entry.option !== undefined) {
      outcome = await chooseOption(control, entry.option, entry.previous === true)
    } else if (entry.do === "toggle") {
      outcome = await toggle(control, entry.previous === true)
    } else if (entry.do === "choose") {
      outcome =
        entry.previous === ""
          ? { ok: false, message: "it had no value before" }
          : await choose(control, String(entry.previous))
    } else {
      outcome = await fill(control, String(entry.previous))
    }
    if (!outcome.ok) {
      skipped.push(`${quote(entry.key)}: ${outcome.message}`)
      continue
    }
    const after = valueOf(control.el.isConnected ? readControl(control.el) : control)
    undone.push(`${quote(entry.key)}: ${show(before)} → ${show(after)}`)
    changed({ step: entry.step, do: entry.do, target: entry.key, control: entry.key, before, after })
  }
  for (const press of presses) skipped.push(`pressing ${quote(press)} can't be taken back`)
  return { ok: skipped.length === 0, undone, skipped }
}

export { undoSteps }
