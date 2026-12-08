import Stack from "@mui/material/Stack"
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs"
import { DatePicker } from "@mui/x-date-pickers/DatePicker"
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider"
import { MobileDatePicker } from "@mui/x-date-pickers/MobileDatePicker"
import { TimePicker } from "@mui/x-date-pickers/TimePicker"
import type { Dayjs } from "dayjs"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "dates-mui"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 3,
  patternName: "Date and time pickers",
  library: "MUI X Date Pickers 9",
  title: "Project schedule",
  summary: "MUI X: a DatePicker with a sectioned field (one spinbutton per part), a MobileDatePicker that only opens a calendar, and a TimePicker. MUI's range picker is Pro, so ranges are on the Mantine and React Aria screens.",
  cases: [
    { id: "typed-segmented", library: "MUI DatePicker (sectioned field)", task: "Set Start date to 2027-03-15.", check: (s) => same(s.start, "2027-03-15", "Start date") },
    { id: "calendar-only", library: "MUI MobileDatePicker", task: "Set Delivery date to 2027-01-20.", check: (s) => same(s.delivery, "2027-01-20", "Delivery date") },
    { id: "time", library: "MUI TimePicker", task: "Set Meeting time to 2:30 PM.", check: (s) => same(s.meeting, "14:30", "Meeting time") },
  ],
}

const day = (value: Dayjs | null) => (value?.isValid() ? value.format("YYYY-MM-DD") : null)

function DatesMUI() {
  return (
    <Screen title={info.title} summary={info.summary}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <Stack spacing={3} sx={{ maxWidth: 320 }}>
          <DatePicker label="Start date" onChange={(value) => lab.report(ID, { start: day(value) })} />
          <MobileDatePicker label="Delivery date" onAccept={(value) => lab.report(ID, { delivery: day(value) })} />
          <TimePicker label="Meeting time" onChange={(value) => lab.report(ID, { meeting: value?.isValid() ? value.format("HH:mm") : null })} />
        </Stack>
      </LocalizationProvider>
    </Screen>
  )
}

export { info, DatesMUI as Component }
