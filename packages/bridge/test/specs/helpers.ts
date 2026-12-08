import type { Page } from "@playwright/test"
import type { OperateResult, Step } from "@agent-ui/types"

type Saved = {
  name: string
  visibility: string
  members: { id: string; role: string }[]
  email: Record<string, boolean>
  slack: Record<string, boolean>
}

async function open(page: Page, screen: string) {
  await page.goto(`/?screen=${screen}`)
  await page.waitForSelector("body[data-mounted]")
}

function call<T>(page: Page, tool: string, input: unknown = {}) {
  return page.evaluate(
    ([tool, input]) => (window as unknown as { __agent: Record<string, (input: unknown) => Promise<unknown>> }).__agent[tool as string](input),
    [tool, input] as const
  ) as Promise<T>
}

function operate(page: Page, steps: Step[]) {
  return call<OperateResult>(page, "operate", { steps })
}

function saved(page: Page) {
  return page.evaluate(() => (window as unknown as { __saved?: Saved[] }).__saved ?? [])
}

const task: Step[] = [
  { target: "Project name", do: "fill", value: "Atlas" },
  { target: "Visibility", do: "choose", value: "Internal" },
  { target: "Priya Shah > Make admin", do: "press" },
  { target: "Tom Becker > Remove", do: "press" },
  { target: "Remove", do: "press" },
  { target: "Email > Deploy failures", do: "toggle", value: true },
  { target: "Email > Weekly digest", do: "toggle", value: false },
  { target: "Save settings", do: "press" },
]

const screens = ["react-base-ui", "react-ark-ui"] as const

export { call, open, operate, saved, screens, task, type Saved }
