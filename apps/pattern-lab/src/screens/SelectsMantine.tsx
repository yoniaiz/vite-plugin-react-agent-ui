import { Autocomplete, Loader, Select, Stack } from "@mantine/core"
import { useEffect, useState } from "react"
import { CITIES, COUNTRIES, PLANS, searchPeople } from "../data/people.ts"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "selects-mantine"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 1,
  patternName: "Selects and comboboxes",
  library: "Mantine 9",
  title: "Workspace settings",
  summary: "Mantine Select (read-only and searchable), an Autocomplete that fetches as you type, and a city list that depends on the country.",
  cases: [
    { id: "read-only", library: "Mantine Select", task: "Set Plan to Team.", check: (s) => same(s.plan, "Team", "Plan") },
    { id: "searchable", library: "Mantine Select searchable", task: "Set Country to Portugal.", check: (s) => same(s.country, "Portugal", "Country") },
    { id: "async", library: "Mantine Autocomplete, async", task: "Set Assignee to Grace Hopper.", check: (s) => same(s.assignee, "Grace Hopper", "Assignee") },
    {
      id: "dependent",
      library: "Mantine Select, dependent",
      task: "Set Shipping country to Japan and City to Osaka.",
      check: (s) => same([s.shipCountry, s.city], ["Japan", "Osaka"], "Shipping country and City"),
    },
  ],
}

function AssigneeField() {
  const [value, setValue] = useState("")
  const [options, setOptions] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!value.trim()) {
      setOptions([])
      return
    }
    let current = true
    setLoading(true)
    searchPeople(value).then((found) => {
      if (!current) return
      setOptions(found)
      setLoading(false)
    })
    return () => {
      current = false
    }
  }, [value])

  return (
    <Autocomplete
      label="Assignee"
      placeholder="Search people"
      value={value}
      data={options}
      filter={({ options }) => options}
      rightSection={loading ? <Loader size={16} /> : null}
      onChange={setValue}
      onOptionSubmit={(name) => lab.report(ID, { assignee: name })}
    />
  )
}

function SelectsMantine() {
  const [shipCountry, setShipCountry] = useState<string | null>(null)
  const [city, setCity] = useState<string | null>(null)

  return (
    <Screen title={info.title} summary={info.summary}>
      <Stack maw={420}>
        <Select label="Plan" data={PLANS} onChange={(plan) => lab.report(ID, { plan })} />
        <Select label="Country" data={COUNTRIES} searchable onChange={(country) => lab.report(ID, { country })} />
        <AssigneeField />
        <Select
          label="Shipping country"
          data={Object.keys(CITIES)}
          value={shipCountry}
          onChange={(next) => {
            setShipCountry(next)
            setCity(null)
            lab.report(ID, { shipCountry: next, city: null })
          }}
        />
        <Select
          label="City"
          data={shipCountry ? CITIES[shipCountry] : []}
          disabled={!shipCountry}
          placeholder={shipCountry ? "Pick a city" : "Choose a country first"}
          value={city}
          onChange={(next) => {
            setCity(next)
            lab.report(ID, { city: next })
          }}
        />
      </Stack>
    </Screen>
  )
}

export { info, SelectsMantine as Component }
