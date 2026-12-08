import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker,
  DateRangePicker,
  DateSegment,
  Dialog,
  Group,
  Heading,
  Label,
  Popover,
  RangeCalendar,
  TimeField,
} from "react-aria-components"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "dates-react-aria"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 3,
  patternName: "Date and time pickers",
  library: "React Aria Components 1",
  title: "Trip booking",
  summary: "React Aria: a DatePicker (segmented DateInput plus a calendar button), a DateRangePicker and a TimeField, as in React Aria's docs.",
  cases: [
    { id: "segmented", library: "React Aria DatePicker", task: "Set Check-in to 2027-03-15.", check: (s) => same(s.checkIn, "2027-03-15", "Check-in") },
    {
      id: "range",
      library: "React Aria DateRangePicker",
      task: "Set Trip dates from 2027-04-01 to 2027-04-10.",
      check: (s) => same(s.trip, ["2027-04-01", "2027-04-10"], "Trip dates"),
    },
    { id: "time", library: "React Aria TimeField", task: "Set Alarm to 7:45 AM.", check: (s) => same(s.alarm, "07:45", "Alarm") },
  ],
}

function CalendarPopover({ range }: { range?: boolean }) {
  return (
    <Popover className="popover">
      <Dialog>
        {range ? (
          <RangeCalendar>
            <header className="calendar-header">
              <Button slot="previous">◀</Button>
              <Heading />
              <Button slot="next">▶</Button>
            </header>
            <CalendarGrid>{(date) => <CalendarCell date={date} className="calendar-cell" />}</CalendarGrid>
          </RangeCalendar>
        ) : (
          <Calendar>
            <header className="calendar-header">
              <Button slot="previous">◀</Button>
              <Heading />
              <Button slot="next">▶</Button>
            </header>
            <CalendarGrid>{(date) => <CalendarCell date={date} className="calendar-cell" />}</CalendarGrid>
          </Calendar>
        )}
      </Dialog>
    </Popover>
  )
}

function DatesReactAria() {
  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="stack narrow">
        <DatePicker className="ra-field" onChange={(value) => lab.report(ID, { checkIn: value ? value.toString() : null })}>
          <Label>Check-in</Label>
          <Group className="ra-group">
            <DateInput className="ra-input">{(segment) => <DateSegment segment={segment} className="ra-segment" />}</DateInput>
            <Button className="ghost">▼</Button>
          </Group>
          <CalendarPopover />
        </DatePicker>
        <DateRangePicker className="ra-field" onChange={(value) => lab.report(ID, { trip: value ? [value.start.toString(), value.end.toString()] : null })}>
          <Label>Trip dates</Label>
          <Group className="ra-group">
            <DateInput slot="start" className="ra-input">
              {(segment) => <DateSegment segment={segment} className="ra-segment" />}
            </DateInput>
            <span aria-hidden="true">–</span>
            <DateInput slot="end" className="ra-input">
              {(segment) => <DateSegment segment={segment} className="ra-segment" />}
            </DateInput>
            <Button className="ghost">▼</Button>
          </Group>
          <CalendarPopover range />
        </DateRangePicker>
        <TimeField className="ra-field" onChange={(value) => lab.report(ID, { alarm: value ? value.toString().slice(0, 5) : null })}>
          <Label>Alarm</Label>
          <DateInput className="ra-input">{(segment) => <DateSegment segment={segment} className="ra-segment" />}</DateInput>
        </TimeField>
      </div>
    </Screen>
  )
}

export { info, DatesReactAria as Component }
