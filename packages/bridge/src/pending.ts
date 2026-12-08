import type { Action, Step, StepDone } from "@agent-ui/types"
import { settle } from "./driver"
import { find } from "./finder"
import { isShown, nameOf, textOutsideControls } from "./reader"
import { collapse, quote } from "./text"

type Pending = { done: StepDone | undefined; notice: string; until: number }

type Holder = { done: StepDone[]; pending: Pending | null }

const NOTICES = "[role=alert], [role=status], [role=log], [aria-live=polite], [aria-live=assertive], [data-sonner-toast]"
const BUTTONS = "button, [role=button]"
const UNDO = /\bundo\b/i
const UNDO_WAIT_MS = 10_000
const POLL_MS = 100
const NOTICE_TEXT_CAP = 80
const ON_CONTROLS: ReadonlySet<Action> = new Set(["fill", "choose", "toggle", "press"])

const overdue = new WeakSet<Element>()

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function undoNotices() {
  const found = new Set<Element>()
  for (const notice of document.querySelectorAll(NOTICES)) {
    if (notice.closest("[data-agent-ui]") || !isShown(notice)) continue
    for (const button of notice.querySelectorAll(BUTTONS)) {
      const inner = button.parentElement?.closest(NOTICES)
      if (inner && !overdue.has(inner) && isShown(button) && UNDO.test(nameOf(button))) found.add(inner)
    }
  }
  return [...found]
}

function noticeText(notices: Element[]) {
  const text = collapse(notices.map((notice) => textOutsideControls(notice)).join(" "))
  return text.length > NOTICE_TEXT_CAP ? `${text.slice(0, NOTICE_TEXT_CAP - 1)}…` : text
}

function actsOnNotice(next: Step | undefined, notices: Element[]) {
  if (!next || !ON_CONTROLS.has(next.do) || typeof next.target !== "string") return false
  const { found } = find(next.target, next.do)
  return found.kind === "one" && notices.some((notice) => notice.contains(found.control.el))
}

function notePending(holder: Holder, done: StepDone) {
  const notices = undoNotices()
  if (notices.length) holder.pending = { done, notice: noticeText(notices), until: performance.now() + UNDO_WAIT_MS }
}

async function holdPending(holder: Holder, signal: AbortSignal, next?: Step) {
  let notices = undoNotices()
  if (notices.length && actsOnNotice(next, notices)) {
    holder.pending = null
    return
  }
  const pending = holder.pending ?? (notices.length ? { done: holder.done.at(-1), notice: noticeText(notices), until: performance.now() + UNDO_WAIT_MS } : null)
  holder.pending = null
  if (!pending) return
  while (notices.length && performance.now() < pending.until && !signal.aborted) {
    await wait(POLL_MS)
    notices = undoNotices()
  }
  const what = pending.notice ? `the notice ${quote(pending.notice)}` : "its notice"
  if (notices.length) {
    for (const notice of notices) overdue.add(notice)
    if (pending.done) pending.done.did += `; pending: can still be undone, ${what} still offers Undo after ${UNDO_WAIT_MS / 1000} s`
    return
  }
  await settle()
  if (pending.done) pending.done.did += `; ${what} closed without Undo, so it holds`
}

export { holdPending, notePending, type Pending }
