import { expect, test, type Page } from "@playwright/test"
import type { AppMapData, MapScreen, ToolDescription } from "@agent-ui/types"
import { call, open } from "./helpers"

const SEE_SCREEN_BUDGET = 8_000
const SEE_APP_BUDGET = 8_000
const SCREEN_LIST_BUDGET = 2_000
const DESCRIPTIONS_TODAY = 4_828
const DESCRIPTIONS_BUDGET = Math.floor(DESCRIPTIONS_TODAY * 1.1)

const AREAS = ["Accounts", "Budget", "Reports", "Payees", "Rules", "Schedules", "Settings", "Imports", "Goals", "Tags"]

function screen(index: number): MapScreen {
  const area = AREAS[index % AREAS.length]
  const path = `/${area.toLowerCase()}/page-${index}${index % 4 === 0 ? "/:id" : ""}`
  return {
    id: `screen-${index}`,
    path,
    ...(index % 4 === 0 ? { params: ["id"] } : {}),
    component: `${area}Page${index}`,
    headings: [`${area} ${index}`, `Details of ${area.toLowerCase()} ${index}`],
    texts: Array.from({ length: 6 }, (_, at) => `${area} text ${index}-${at}`),
    controls: [
      { kind: "button", label: `Save ${area.toLowerCase()} ${index}` },
      { kind: "button", label: "Cancel" },
      { kind: "button", label: `Delete ${index}` },
      { kind: "textbox", label: `${area} name` },
      { kind: "textbox", label: "Notes", section: "Details" },
      { kind: "switch", label: `Enable ${area.toLowerCase()} alerts`, section: "Alerts" },
      { kind: "combobox", label: "Period", options: ["Week", "Month", "Year"] },
      { kind: "link", expression: "row.name" },
    ],
    links: [{ to: `/${area.toLowerCase()}/page-${(index + 1) % 300}`, text: "Next" }],
    from: [{ screen: `/${area.toLowerCase()}`, text: `${area} ${index}` }],
  }
}

const bigMap: AppMapData = {
  note: "",
  routers: ["react-router"],
  base: "/",
  screens: Array.from({ length: 300 }, (_, index) => screen(index)),
  unseen: { routes: 2, translated: 40, dynamic: 120 },
}

async function openSizes(page: Page) {
  await open(page, "sizes")
  await page.waitForFunction(() => document.querySelectorAll("tbody tr").length > 0)
  await page.evaluate((map) => (window as unknown as { __agent: { setAppMap(map: AppMapData): void } }).__agent.setAppMap(map), bigMap)
}

test("see_screen stays small on a page with many controls, thousands of rows, many hooks and actions, and many notes", async ({ page }) => {
  await openSizes(page)
  const answer = await call<Record<string, unknown>>(page, "see_screen")
  const size = JSON.stringify(answer).length
  console.log(`see_screen: ${size} characters (budget ${SEE_SCREEN_BUDGET})`)

  expect(answer.data).toBeDefined()
  expect(answer.moreActions).toBeGreaterThan(100)
  expect(answer.more).toBeGreaterThan(500)
  expect((answer.notes as string[]).length).toBeGreaterThan(10)
  expect(size).toBeLessThan(SEE_SCREEN_BUDGET)
})

test("see_app's first answer stays within its budget on an app map with 300 screens, and search and detail still reach every screen", async ({ page }) => {
  await openSizes(page)
  const answer = await call<{ note: string; screens: string[] }>(page, "see_app")
  const size = JSON.stringify(answer).length
  console.log(`see_app first answer, 300 screens: ${size} characters (budget ${SEE_APP_BUDGET})`)

  expect(answer.note).toContain("300 screens")
  expect(answer.screens).toHaveLength(AREAS.length)
  expect(answer.screens.find((line) => line.includes("/goals/"))).toContain("30 screens under /goals/")
  expect(size).toBeLessThan(SEE_APP_BUDGET)

  const found = await call<{ found: string[] }>(page, "see_app", { text: "save goals 288" })
  expect(found.found[0]).toContain("/goals/page-288/:id")

  const detail = await call<{ screen: string[] }>(page, "see_app", { screen: "/goals/page-288/:id" })
  expect(detail.screen[0]).toContain("/goals/page-288/:id")

  const missing = await call<{ message: string }>(page, "see_app", { screen: "/goals/nowhere" })
  console.log(`see_app "no such screen", 300 screens: ${missing.message.length} characters (budget ${SCREEN_LIST_BUDGET})`)
  expect(missing.message).toContain("/goals/page-8")
  expect(missing.message).not.toContain("/budget/")
  expect(missing.message.length).toBeLessThan(SCREEN_LIST_BUDGET)
})

test("the tool descriptions an app with live data and an app map gets stay within their budget", async ({ page }) => {
  await openSizes(page)
  const tools = await page.evaluate(() => (window as unknown as { __agent: { tools: ToolDescription[] } }).__agent.tools.map(({ name, description }) => ({ name, description })))
  const size = tools.reduce((sum, tool) => sum + tool.description.length, 0)
  console.log(`tool descriptions (${tools.map((tool) => tool.name).join(", ")}): ${size} characters (budget ${DESCRIPTIONS_BUDGET})`)

  expect(tools.map((tool) => tool.name)).toEqual(["run", "see_screen", "find", "see_app"])
  expect(size).toBeLessThan(DESCRIPTIONS_BUDGET)
})
