import Autocomplete from "@mui/material/Autocomplete"
import CircularProgress from "@mui/material/CircularProgress"
import FormControl from "@mui/material/FormControl"
import InputLabel from "@mui/material/InputLabel"
import MenuItem from "@mui/material/MenuItem"
import Select from "@mui/material/Select"
import Stack from "@mui/material/Stack"
import TextField from "@mui/material/TextField"
import { forwardRef, useEffect, useState, type HTMLAttributes, type ReactNode } from "react"
import { List, type RowComponentProps } from "react-window"
import { COUNTRIES, PLANS, searchPeople } from "../data/people.ts"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "selects-mui"
const ACCOUNTS = Array.from({ length: 2000 }, (_, index) => `Account ${String(index + 1).padStart(4, "0")}`)
const ROW_HEIGHT = 36

type OptionTuple = [HTMLAttributes<HTMLLIElement> & { key?: string }, string]

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 1,
  patternName: "Selects and comboboxes",
  library: "MUI 9",
  title: "Expense report",
  summary: "MUI Select, Autocomplete, an Autocomplete that searches as you type, and a virtualized Autocomplete over 2,000 accounts (react-window, as MUI's docs show).",
  cases: [
    { id: "read-only", library: "MUI Select", task: "Set Plan to Team.", check: (s) => same(s.plan, "Team", "Plan") },
    { id: "searchable", library: "MUI Autocomplete", task: "Set Country to Portugal.", check: (s) => same(s.country, "Portugal", "Country") },
    { id: "async", library: "MUI Autocomplete, async", task: "Set Assignee to Grace Hopper.", check: (s) => same(s.assignee, "Grace Hopper", "Assignee") },
    { id: "virtualized", library: "MUI Autocomplete + react-window", task: "Set Ledger account to Account 1542.", check: (s) => same(s.account, "Account 1542", "Ledger account") },
  ],
}

function Row({ index, style, ariaAttributes, items }: RowComponentProps<{ items: OptionTuple[] }>) {
  const [props, option] = items[index]
  const { key, ...rest } = props
  return (
    <li key={key} {...ariaAttributes} {...rest} style={{ ...style, display: "flex", alignItems: "center", padding: "0 16px" }}>
      {option}
    </li>
  )
}

const Listbox = forwardRef<HTMLUListElement, HTMLAttributes<HTMLElement>>(function Listbox({ children, ...other }, ref) {
  const items = children as unknown as OptionTuple[]
  return (
    <div ref={ref as never}>
      <List
        {...other}
        tagName="ul"
        rowCount={items.length}
        rowHeight={ROW_HEIGHT}
        rowComponent={Row}
        rowProps={{ items }}
        style={{ height: Math.min(8, items.length) * ROW_HEIGHT, margin: 0, padding: 0 }}
      />
    </div>
  )
})

function AssigneeField() {
  const [input, setInput] = useState("")
  const [options, setOptions] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!input.trim()) {
      setOptions([])
      return
    }
    let current = true
    setLoading(true)
    searchPeople(input).then((found) => {
      if (!current) return
      setOptions(found)
      setLoading(false)
    })
    return () => {
      current = false
    }
  }, [input])

  return (
    <Autocomplete
      options={options}
      filterOptions={(items) => items}
      loading={loading}
      onInputChange={(_, value) => setInput(value)}
      onChange={(_, value) => lab.report(ID, { assignee: value })}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Assignee"
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              endAdornment: (
                <>
                  {loading ? <CircularProgress color="inherit" size={18} /> : null}
                  {params.slotProps.input.endAdornment}
                </>
              ),
            },
          }}
        />
      )}
    />
  )
}

function SelectsMUI() {
  const [plan, setPlan] = useState("")

  return (
    <Screen title={info.title} summary={info.summary}>
      <Stack spacing={3} sx={{ maxWidth: 420 }}>
        <FormControl fullWidth>
          <InputLabel id="plan-label">Plan</InputLabel>
          <Select
            labelId="plan-label"
            label="Plan"
            value={plan}
            onChange={(event) => {
              setPlan(event.target.value)
              lab.report(ID, { plan: event.target.value })
            }}
          >
            {PLANS.map((item) => (
              <MenuItem key={item} value={item}>
                {item}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Autocomplete options={COUNTRIES} onChange={(_, value) => lab.report(ID, { country: value })} renderInput={(params) => <TextField {...params} label="Country" />} />
        <AssigneeField />
        <Autocomplete
          options={ACCOUNTS}
          disableListWrap
          slots={{ listbox: Listbox as never }}
          renderOption={(props, option) => [props, option] as unknown as ReactNode}
          onChange={(_, value) => lab.report(ID, { account: value })}
          renderInput={(params) => <TextField {...params} label="Ledger account" />}
        />
      </Stack>
    </Screen>
  )
}

export { info, SelectsMUI as Component }
