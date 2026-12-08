import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { chromium } from "@playwright/test"
import { BASE, openScreen, startLab } from "./lab.mjs"

const CALL_TIMEOUT_MS = 90_000
const SETTLE_MS = 600

let lab
let browser
let context

async function running() {
  try {
    return (await fetch(BASE, { signal: AbortSignal.timeout(2000) })).ok
  } catch {
    return false
  }
}

before(async () => {
  lab = (await running()) && process.env.LAB_RUNNING ? { base: BASE, stop() {} } : await startLab(() => {})
  browser = await chromium.launch({ headless: true })
  context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
})

after(async () => {
  await browser?.close()
  lab?.stop()
})

async function onScreen(screen, script) {
  const { page } = await openScreen(context, lab.base, `/${screen}`)
  try {
    const answer = await page.evaluate(
      ([script, timeout]) =>
        Promise.race([
          window.agentUI.call("run", { script }),
          new Promise((resolve) => setTimeout(() => resolve({ ok: false, error: { message: `no answer within ${timeout} ms` } }), timeout)),
        ]),
      [script, CALL_TIMEOUT_MS]
    )
    await page.waitForTimeout(SETTLE_MS)
    const check = await page.evaluate((id) => window.__lab.check(id), screen)
    return { answer, check }
  } finally {
    await page.close()
  }
}

const dids = (answer) => answer.steps.map((step) => step.did)

test("MUI X DatePicker: a sectioned date field takes the whole date and reads it back", async () => {
  const { answer, check } = await onScreen("dates-mui", `await fill("Start date", "2027-03-15")\nawait expect("Start date", "2027-03-15")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `date field "Start date": filled "2027-03-15"; it reads "03/15/2027"`)
  assert.equal(check["typed-segmented"], true)
})

test("MUI X MobileDatePicker: its sectioned field takes the date", async () => {
  const { answer, check } = await onScreen("dates-mui", `await fill("Delivery date", "2027-01-20")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(check["calendar-only"], true)
})

test("MUI X TimePicker: hours, minutes and meridiem from one time", async () => {
  const { answer, check } = await onScreen("dates-mui", `await fill("Meeting time", "2:30 PM")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `time field "Meeting time": filled "2:30 PM"; it reads "02:30 PM"`)
  assert.equal(check.time, true)
})

test("React Aria DatePicker: segments typed as one date", async () => {
  const { answer, check } = await onScreen("dates-react-aria", `await fill("Check-in", "2027-03-15")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(check.segmented, true)
})

test("React Aria DateRangePicker: start and end from one value, both verified", async () => {
  const { answer, check } = await onScreen("dates-react-aria", `await fill("Trip dates", "2027-04-01 to 2027-04-10")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `date field "Trip dates": filled "2027-04-01 to 2027-04-10"; it reads "4/1/2027 – 4/10/2027"`)
  assert.equal(check.range, true)
})

test("React Aria DateRangePicker: one date for a range fails and says why", async () => {
  const { answer, check } = await onScreen("dates-react-aria", `await fill("Trip dates", "2027-04-01")`)
  assert.equal(answer.ok, false)
  assert.match(answer.error.message, /holds a start and an end date: fill both at once/)
  assert.notEqual(check.range, true)
})

test("React Aria DateRangePicker: each end in its own step, both verified", async () => {
  const { answer, check } = await onScreen("dates-react-aria", `await fill("Trip dates start", "2027-04-01")\nawait fill("Trip dates end", "2027-04-10")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.deepEqual(dids(answer), [
    `date field "Trip dates": filled its start with "2027-04-01"; it reads "4/1/2027 –"`,
    `date field "Trip dates": filled its end with "2027-04-10"; it reads "4/1/2027 – 4/10/2027"`,
  ])
  assert.equal(check.range, true)
})

test("React Aria TimeField: a 12-hour time", async () => {
  const { answer, check } = await onScreen("dates-react-aria", `await fill("Alarm", "7:45 AM")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(check.time, true)
})

test("React Aria calendar popover: the calendar button picks the day by its full-date name", async () => {
  const { answer, check } = await onScreen("dates-react-aria", `await fill("Calendar Check-in", "2027-03-15")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /opened its calendar and picked 2027-03-15; it reads "3\/15\/2027"$/)
  assert.equal(check.segmented, true)
})

test("Mantine DatePickerInput: a calendar-only picker is walked to the month and the day pressed", async () => {
  const { answer, check } = await onScreen("dates-mantine", `await fill("Due date", "2027-02-14")\nawait expect("Due date", "2027-02-14")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `button "Due date": opened its calendar and picked 2027-02-14; it reads "February 14, 2027"`)
  assert.equal(check["calendar-only"], true)
})

test("Mantine DatePickerInput range: two days pressed, both verified", async () => {
  const { answer, check } = await onScreen("dates-mantine", `await fill("Vacation", "2027-07-01 – 2027-07-14")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.match(answer.steps[0].did, /picked 2027-07-01 and 2027-07-14; it reads "July 1, 2027 – July 14, 2027"$/)
  assert.equal(check.range, true)
})

test("Mantine DatePickerInput range: start and end as two steps, as the agent wrote them", async () => {
  const { answer, check } = await onScreen("dates-mantine", `await fill("Vacation start", "2027-07-01")\nawait fill("Vacation end", "2027-07-14")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.deepEqual(dids(answer), [
    `button "Vacation": opened its calendar and picked 2027-07-01 as the start; the calendar stays open for the end`,
    `button "Vacation": picked 2027-07-14 as the end; it reads "July 1, 2027 – July 14, 2027"`,
  ])
  assert.equal(check.range, true)
})

test("Mantine TimeInput: a native time input is a field, set in its own format", async () => {
  const { answer, check } = await onScreen("dates-mantine", `await fill("Reminder time", "9:30 AM")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `field "Reminder time": filled "9:30 AM"; it reads "09:30"`)
  assert.equal(check.time, true)
})

test("react-select isSearchable=false: opened through its box, the option picked", async () => {
  const { answer, check } = await onScreen("selects-react-select", `await choose("Plan", "Team")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `select "Plan": chose "Team"`)
  assert.equal(check["read-only"], true)
})

test("react-select: the value doesn't carry the live region's words", async () => {
  const { answer, check } = await onScreen("selects-react-select", `await choose("Assignee", "Grace Hopper")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.values.Assignee, "Grace Hopper")
  assert.equal(check.async, true)
})

test("CodeMirror: the old text is replaced, not appended to", async () => {
  const { answer, check } = await onScreen("editors", `await fill("Config", '{"retries": 3}')\nawait press("Save")`)
  assert.equal(answer.ok, true, answer.error?.message)
  assert.equal(answer.steps[0].did, `field "Config": filled "{"retries": 3}"`)
  assert.equal(check.codemirror, true)
})
