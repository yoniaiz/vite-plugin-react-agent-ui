import type { PreviewResult, PreviewStep, Step } from "@agent-ui/types"
import { parseTarget } from "./finder"
import { type Control, openModal, readControls, valueOf } from "./reader"
import { closedPlaces, describePath, look, openPlace, search, startLooking } from "./revealer"
import { placeFor } from "./app"
import { loadMap } from "./map-source"
import { checkShape, quoteKey } from "./runner"
import { quote } from "./text"

type Located = Omit<PreviewStep, "step" | "do" | "target">

function seen(control: Control, behind?: string): Located {
  return {
    control: quoteKey(control),
    value: valueOf(control),
    ...(behind ? { behind } : {}),
    ...(control.confirm !== undefined ? { confirm: control.confirm } : {}),
  }
}

async function locate(step: Step): Promise<Located> {
  if (step.do === "go") {
    try {
      return { control: `screen ${quote(placeFor(await loadMap().catch(() => null), step.target).path)}` }
    } catch (error) {
      return { message: String((error as Error).message ?? error) }
    }
  }
  const wanted = parseTarget(step.target)
  startLooking()
  const first = await look(wanted, step)
  if (first.found.kind === "one") {
    const result = seen(first.found.control, first.behind ?? first.by)
    await first.close?.()
    return result
  }
  if (first.found.kind === "many") {
    return { message: `fits ${first.found.candidates.length} controls: ${first.found.candidates.map(quoteKey).join(", ")}` }
  }
  if (first.note) return { message: `nothing is called ${quote(step.target)}: ${first.note}` }
  if (openModal()) return { message: `nothing called ${quote(step.target)} is in the open dialog` }
  const result = await search(wanted, step)
  if (result.kind === "many") return { message: `in more than one place: ${result.controls.map(quoteKey).join(", ")}` }
  if (result.kind === "none") return { message: "not on the page now; an earlier step may make it appear" }
  const closers: (() => Promise<void>)[] = []
  try {
    for (const place of result.path) {
      const again = closedPlaces(readControls().controls).find((candidate) => candidate.key === place.key)
      if (!again) return { message: `was in ${describePath(result.path)}, but it closed again` }
      closers.unshift(await openPlace(again))
    }
    const there = await look(wanted, step)
    if (there.found.kind !== "one") return { message: `was in ${describePath(result.path)}, but it moved` }
    const located = seen(there.found.control, describePath(result.path))
    await there.close?.()
    return located
  } finally {
    for (const close of closers) await close()
  }
}

async function previewSteps(input: unknown): Promise<PreviewResult> {
  const steps = checkShape(input)
  if (typeof steps === "string") return { ok: false, steps: [], error: steps }
  const located: PreviewStep[] = []
  for (const [index, step] of steps.entries()) {
    located.push({ step: index + 1, do: step.do, target: step.target, ...(await locate(step)) })
  }
  return { ok: located.every((step) => step.message === undefined), steps: located }
}

export { previewSteps }
