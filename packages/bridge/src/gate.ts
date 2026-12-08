import type { ApprovalRequest, Approve } from "@agent-ui/types"

type Gate = {
  approve: Approve | null
  timeout: number
  tool: string
  source: string
  signal: AbortSignal
}

const DEFAULT_TIMEOUT_MS = 5 * 60_000
const STOPPED = "the call was stopped"

function seconds(ms: number) {
  return ms >= 60_000 && ms % 60_000 === 0 ? `${ms / 60_000} min` : `${Math.round(ms / 100) / 10} s`
}

function messageOf(error: unknown) {
  return String((error as Error)?.message ?? error)
}

function unattended(request: Omit<ApprovalRequest, "tool" | "source">) {
  return request.confirm === undefined ? null : `needs a person: ${request.confirm} Ask the person to do this step`
}

async function pass(gate: Gate, request: Omit<ApprovalRequest, "tool" | "source">): Promise<string | null> {
  if (gate.signal.aborted) return STOPPED
  const { approve } = gate
  if (!approve) return unattended(request)
  const prompt = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let stop: (() => void) | undefined
  const ended = new Promise<string>((resolve) => {
    timer = setTimeout(() => {
      prompt.abort(new DOMException("No answer in time.", "TimeoutError"))
      resolve(`no answer from the person within ${seconds(gate.timeout)}`)
    }, gate.timeout)
    stop = () => {
      prompt.abort(gate.signal.reason)
      resolve(STOPPED)
    }
    gate.signal.addEventListener("abort", stop, { once: true })
  })
  const answered = Promise.resolve()
    .then(() => approve({ ...request, tool: gate.tool, source: gate.source }, { signal: prompt.signal }))
    .then(
      (yes) => (yes === true ? null : yes === null ? unattended(request) : "the person said no"),
      (error) => (prompt.signal.aborted ? STOPPED : `the approval check failed: ${messageOf(error)}`)
    )
  try {
    return await Promise.race([answered, ended])
  } finally {
    clearTimeout(timer)
    if (stop) gate.signal.removeEventListener("abort", stop)
  }
}

export { DEFAULT_TIMEOUT_MS, type Gate, messageOf, pass, STOPPED }
