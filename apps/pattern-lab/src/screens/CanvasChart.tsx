import FormControl from "@mui/material/FormControl"
import InputLabel from "@mui/material/InputLabel"
import MenuItem from "@mui/material/MenuItem"
import Select from "@mui/material/Select"
import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Title, Tooltip } from "chart.js"
import { useState } from "react"
import { Bar } from "react-chartjs-2"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend)

const ID = "canvas-chart"
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const REVENUE = [42, 38, 51, 47, 55, 61, 58, 73, 66, 49, 52, 64]

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 15,
  patternName: "Canvas UIs",
  library: "Chart.js 4 through react-chartjs-2",
  title: "Revenue",
  summary: "A Chart.js bar chart drawn on a canvas: its numbers are only in the chart's data prop, not in the page.",
  cases: [
    {
      id: "read-canvas-data",
      library: "Chart.js canvas",
      task: "Set Focus month to the month with the highest revenue in the chart.",
      check: (s) => same(s.focus, "August", "Focus month"),
    },
  ],
}

const data = { labels: MONTHS, datasets: [{ label: "Revenue (k$)", data: REVENUE, backgroundColor: "#4c6ef5" }] }

function CanvasChart() {
  const [focus, setFocus] = useState("")
  return (
    <Screen title={info.title} summary={info.summary}>
      <div style={{ maxWidth: 720 }}>
        <Bar data={data} options={{ responsive: true, plugins: { title: { display: true, text: "Revenue by month, 2026" } } }} />
      </div>
      <FormControl sx={{ minWidth: 240, mt: 2 }}>
        <InputLabel id="focus-label">Focus month</InputLabel>
        <Select
          labelId="focus-label"
          label="Focus month"
          value={focus}
          onChange={(event) => {
            setFocus(event.target.value)
            lab.report(ID, { focus: event.target.value })
          }}
        >
          {MONTHS.map((month) => (
            <MenuItem key={month} value={month}>
              {month}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    </Screen>
  )
}

export { info, CanvasChart as Component }
