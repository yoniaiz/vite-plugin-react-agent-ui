import { Stack } from "@mantine/core"
import { DateInput, DatePickerInput, TimeInput } from "@mantine/dates"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "dates-mantine"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 3,
  patternName: "Date and time pickers",
  library: "Mantine Dates 9",
  title: "Leave request",
  summary: "Mantine Dates: a DateInput you type into (DD/MM/YYYY), a DatePickerInput that only opens a calendar, a range DatePickerInput and a TimeInput.",
  cases: [
    { id: "typed", library: "Mantine DateInput", task: "Set Birthday to 1990-04-12.", check: (s) => same(s.birthday, "1990-04-12", "Birthday") },
    { id: "calendar-only", library: "Mantine DatePickerInput", task: "Set Due date to 2027-02-14.", check: (s) => same(s.due, "2027-02-14", "Due date") },
    {
      id: "range",
      library: "Mantine DatePickerInput type=range",
      task: "Set Vacation from 2027-07-01 to 2027-07-14.",
      check: (s) => same(s.vacation, ["2027-07-01", "2027-07-14"], "Vacation"),
    },
    { id: "time", library: "Mantine TimeInput", task: "Set Reminder time to 09:30.", check: (s) => same(s.reminder, "09:30", "Reminder time") },
  ],
}

function DatesMantine() {
  return (
    <Screen title={info.title} summary={info.summary}>
      <Stack maw={360}>
        <DateInput label="Birthday" valueFormat="DD/MM/YYYY" placeholder="DD/MM/YYYY" onChange={(value) => lab.report(ID, { birthday: value })} />
        <DatePickerInput label="Due date" placeholder="Pick a date" onChange={(value) => lab.report(ID, { due: value })} />
        <DatePickerInput type="range" label="Vacation" placeholder="Pick dates" onChange={(value) => lab.report(ID, { vacation: value })} />
        <TimeInput label="Reminder time" onChange={(event) => lab.report(ID, { reminder: event.currentTarget.value })} />
      </Stack>
    </Screen>
  )
}

export { info, DatesMantine as Component }
