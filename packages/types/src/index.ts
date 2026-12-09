type Action = "fill" | "choose" | "toggle" | "press" | "expect" | "go" | "drag"

type Value = string | number | boolean | null

type Step = {
  target: string
  do: Action
  value?: Value
  position?: "before" | "after"
}

type StepDone = {
  step: number
  target: string
  did: string
  changes?: string[]
}

type OperateResult = {
  ok: boolean
  error?: { step: number; message: string }
  steps: StepDone[]
  appeared?: string[]
  open?: string[]
  values: Record<string, Value>
  notes?: string[]
}

type RunResult = {
  ok: boolean
  value?: unknown
  note?: string
  error?: { message: string; line?: number; step?: number }
  steps: StepDone[]
  appeared?: string[]
  open?: string[]
  values: Record<string, Value>
  notes?: string[]
  unreachable?: string[]
}

type DataSummary = {
  id: string
  component: string
  from: string
  shape: string
  count?: number
  sample?: unknown
  note?: string
  instances?: number
}

type LiveAction = {
  name: string
  file: string
  params: string
  from: "module" | "prop" | "hook"
  consequential: boolean
  confirm?: string
  instances?: number
  call: (...args: unknown[]) => unknown
}

type LiveOverview = { data: DataSummary[]; moreData: number; actions: LiveAction[]; moreActions: number }

type LiveChange = { mounted: string[]; unmounted: string[]; changed: string[] }

type LiveSource = {
  data(words?: string): DataSummary[]
  read(words: string): unknown
  subscribe(words: string, listener: (change: LiveChange) => void): () => void
  actions(): LiveAction[]
  hooks(): Record<string, (...args: unknown[]) => unknown>
  guard(value: unknown, onFunction: (fn: (...args: unknown[]) => unknown, key: string) => unknown): unknown
  propsAt?(el: Element): { component: string; root: Element; props: Record<string, string> }[]
  overview(options?: { near?: Element[]; words?: string; data?: number; actions?: number }): LiveOverview
}

type SeenControl = {
  target: string
  kind: string
  name: string
  nameFrom?: string
  value: Value
  state?: string[]
  row?: string
  place?: string
  behind?: string
  needsPerson?: string
  description?: string
  options?: string[]
  moreOptions?: number
}

type ScreenResult = {
  controls: string[]
  unreachable?: string[]
  notes?: string[]
  data?: DataSummary[]
  moreData?: number
  actions?: string[]
  moreActions?: number
  more?: number
  closed?: string[]
  lists?: string[]
  keys?: string[]
  note?: string
}

type FindResult = {
  found: string[]
  more?: number
  lists?: string[]
  message?: string
  unreachable?: string[]
}

type JSONSchema = {
  type?: string | string[]
  description?: string
  properties?: Record<string, JSONSchema>
  items?: JSONSchema
  required?: string[]
  enum?: readonly unknown[]
  additionalProperties?: boolean
  minItems?: number
}

type ToolDescription = {
  name: string
  description: string
  inputSchema: JSONSchema
}

type ApprovalRequest = {
  tool: string
  source: string
  step: number
  do: Action | "call" | "key"
  target: string
  value?: Value
  fullValue?: string
  control: string
  confirm?: string
}

type Approve = (request: ApprovalRequest, options: { signal: AbortSignal }) => boolean | null | Promise<boolean | null>

type AgentChange = {
  call: number
  step: number
  do: Action
  target: string
  control: string
  before: Value
  after: Value
  source: string
}

type PreviewStep = {
  step: number
  do: Action
  target: string
  control?: string
  value?: Value
  behind?: string
  confirm?: string
  message?: string
}

type PreviewResult = {
  ok: boolean
  steps: PreviewStep[]
  error?: string
}

type UndoResult = {
  ok: boolean
  undone: string[]
  skipped: string[]
}

type MapControl = {
  kind: string
  label?: string
  expression?: string
  section?: string
  options?: string[]
}

type MapScreen = {
  id: string
  path: string
  params?: string[]
  parent?: string
  layout?: boolean
  index?: boolean
  lazy?: boolean
  component?: string
  headings: string[]
  texts: string[]
  controls: MapControl[]
  links: { to: string; text?: string }[]
  from: { screen: string; text?: string }[]
  unseen?: { translated: number; dynamic: number }
}

type AppMapData = {
  note: string
  routers: string[]
  base: string
  screens: MapScreen[]
  unseen: { routes: number; translated: number; dynamic: number }
}

type SeeAppResult = {
  note?: string
  screens?: string[]
  found?: string[]
  screen?: string[]
  more?: number
  message?: string
}

type CallOptions = {
  signal?: AbortSignal
  source?: string
}

export type {
  Action,
  AppMapData,
  MapControl,
  MapScreen,
  SeeAppResult,
  AgentChange,
  ApprovalRequest,
  DataSummary,
  LiveAction,
  LiveOverview,
  LiveChange,
  LiveSource,
  Approve,
  CallOptions,
  PreviewResult,
  PreviewStep,
  RunResult,
  SeenControl,
  UndoResult,
  FindResult,
  JSONSchema,
  OperateResult,
  ScreenResult,
  Step,
  StepDone,
  ToolDescription,
  Value,
}
