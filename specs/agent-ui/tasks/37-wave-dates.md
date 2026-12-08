# 37: Wave dates and the rest of selects: values, not gestures

Model: opus. Depends on: 36. Read with: `README.md`, `_launch-notes.md`.

## Goal

Date and time pickers are the next most common broken pattern: all three date libraries in the lab fail their calendar-only and segmented pickers (task 34). Fix "Wave 2" of `research/pattern-matrix.md`: a date or time is one value, however the picker is built. Also the selects left after task 32. User go (2026-12-07): solve the waves in order.

## Read

- `research/pattern-matrix.md` (section 3 "Date and time pickers", section 1 leftovers, "Wave 2", and the Notes: `see_screen` already shows Mantine's full-date day names and MUI X's "Choose date, selected date is …"), `reports/34.md`, `reports/35.md`, `reports/36.md`, the lab's date and select screens.
- `packages/bridge/src/driver.ts`, `reader.ts`, `finder.ts`.

## Owned paths

- `packages/bridge/**`, `packages/types/**`, `benchmarks/patterns/**` (results), `research/pattern-matrix.md` (new column), `benchmarks/real-apps/**` (results of the check below).

## Do

0. First, before any change: rerun shadcn-admin's S1 and S2 once each with our tools (task 36 changed row naming and didn't rerun them), under the `bench` lock. If either regressed, fix that first and say so.
1. Segmented date and time fields (spinbutton groups: MUI X, React Aria; single and range): `fill(target, "2027-03-15")` (any common format the task uses) sets the whole value, segment by segment, and verifies it by reading the field back as one value.
2. Calendar-only pickers (Mantine, MUI mobile): open the calendar, move month and year to the target, press the day by its full-date accessible name, verify the field's value.
3. Native `date`, `time`, `datetime-local` inputs as plain fields with the value in the input's own format.
4. Ranges: `fill(target, "2027-03-15 – 2027-03-20")` or two steps, both verified.
5. Async comboboxes: anything left after 35 (wait for options that are due; never report "filled" without a pick).
6. react-select's non-searchable select opens on mousedown: open it the way the library expects.
7. CodeMirror: fill by select-all and paste (or the editor's own input path), verified by reading the document text.
8. Each fix general and tested on its lab screen (failing-then-passing). Rerun the lab probes (record before/after); `pnpm bench:check` and one agent run per date and select screen, under the `bench` lock (spending limit $1.50, including step 0). Add an "After wave dates" column.
9. All suites green (as in 35/36).

## Done when

- shadcn S1/S2 checked; every date and time picker in the lab sets and verifies a value from the task's words; the select leftovers pass; probes, `bench:check` and agent runs recorded; suites green.
- Report written per `_launch-notes.md`, last line `TASK 37 COMPLETE` or `TASK 37 BLOCKED: <reason>`.
