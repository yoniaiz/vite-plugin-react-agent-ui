import type { DataSummary, LiveAction, LiveSource } from "@agent-ui/types"
import { quote } from "./text"

const DATA_SHOWN = 6
const ACTIONS_SHOWN = 12
const ACTIONS_LISTED = 50
const SAMPLED = 2
const SHAPE_MAX = 240
const ENTRY_MAX = 1500
const PARAMS_MAX = 100

let source: LiveSource | null = null

function setLiveSource(next: LiveSource | null) {
  source = next
}

function hasLive() {
  return source !== null
}

function liveSource(): LiveSource {
  if (!source) throw new Error("this page has no live data layer")
  return source
}

function actionLine(action: LiveAction) {
  return `${action.name}(${action.params})${action.confirm !== undefined ? ` needs a person: ${action.confirm}` : ""}`
}

function cut(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function shortLine(action: LiveAction) {
  return `${actionLine({ ...action, params: cut(action.params, PARAMS_MAX) })}${action.instances ? ` ×${action.instances}` : ""}`
}

function briefData(summary: DataSummary, index: number): DataSummary {
  const { sample, ...rest } = summary
  const brief = { ...rest, shape: cut(summary.shape, SHAPE_MAX) }
  const sampled = { ...brief, sample }
  return index < SAMPLED && JSON.stringify(sampled).length < ENTRY_MAX ? sampled : brief
}

function screenLive(near: Element[]) {
  const { data, moreData, actions, moreActions } = liveSource().overview({ near, data: DATA_SHOWN, actions: ACTIONS_SHOWN })
  return {
    ...(data.length ? { data: data.map(briefData) } : {}),
    ...(moreData ? { moreData } : {}),
    ...(actions.length ? { actions: actions.map(shortLine) } : {}),
    ...(moreActions ? { moreActions } : {}),
  }
}

function actionList(words: string) {
  const { actions, moreActions } = liveSource().overview({ words, data: 0, actions: ACTIONS_LISTED })
  const lines = actions.map(shortLine)
  return moreActions ? [...lines, `${moreActions} more: add words to narrow`] : lines
}

function findAction(name: unknown): LiveAction {
  const actions = liveSource().actions()
  if (typeof name !== "string" || !name.trim()) {
    throw new Error(`act needs act(name, ...args), with name one of: ${actions.map((action) => action.name).join(", ") || "none on this screen"}`)
  }
  const wanted = name.trim()
  const found =
    actions.find((action) => action.name === wanted) ??
    actions.find((action) => action.name.endsWith(`.${wanted}`)) ??
    actions.find((action) => action.name.toLowerCase() === wanted.toLowerCase())
  if (!found) {
    throw new Error(`there is no action ${quote(wanted)} here. Actions: ${actions.map((action) => action.name).join(", ") || "none on this screen"}`)
  }
  return found
}

function safeResult(value: unknown) {
  return liveSource().guard(value, () => undefined)
}

export { actionList, findAction, hasLive, liveSource, safeResult, screenLive, setLiveSource }
