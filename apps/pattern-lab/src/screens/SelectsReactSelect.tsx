import { useState } from "react"
import Select from "react-select"
import AsyncSelect from "react-select/async"
import { CITIES, COUNTRIES, PLANS, searchPeople } from "../data/people.ts"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "selects-react-select"
const TAGS = ["Urgent", "Billing", "Bug", "Feature", "Question", "Sales"]

type Option = { value: string; label: string }
const toOptions = (items: string[]): Option[] => items.map((item) => ({ value: item, label: item }))

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 1,
  patternName: "Selects and comboboxes",
  library: "react-select 5",
  title: "New ticket",
  summary: "react-select: a non-searchable select, a searchable one, AsyncSelect with loadOptions, a dependent pair and a multi-select.",
  cases: [
    { id: "read-only", library: "react-select isSearchable=false", task: "Set Plan to Team.", check: (s) => same(s.plan, "Team", "Plan") },
    { id: "searchable", library: "react-select", task: "Set Country to Portugal.", check: (s) => same(s.country, "Portugal", "Country") },
    { id: "async", library: "react-select AsyncSelect", task: "Set Assignee to Grace Hopper.", check: (s) => same(s.assignee, "Grace Hopper", "Assignee") },
    {
      id: "dependent",
      library: "react-select, dependent",
      task: "Set Shipping country to Japan and City to Osaka.",
      check: (s) => same([s.shipCountry, s.city], ["Japan", "Osaka"], "Shipping country and City"),
    },
    { id: "multi", library: "react-select isMulti", task: "Add the tags Urgent and Billing.", check: (s) => same([...((s.tags as string[]) ?? [])].sort(), ["Billing", "Urgent"], "Tags") },
  ],
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  )
}

function SelectsReactSelect() {
  const [shipCountry, setShipCountry] = useState<Option | null>(null)
  const [city, setCity] = useState<Option | null>(null)

  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="stack narrow">
        <Field id="plan" label="Plan">
          <Select inputId="plan" options={toOptions(PLANS)} isSearchable={false} onChange={(option) => lab.report(ID, { plan: option?.value ?? null })} />
        </Field>
        <Field id="country" label="Country">
          <Select inputId="country" options={toOptions(COUNTRIES)} onChange={(option) => lab.report(ID, { country: option?.value ?? null })} />
        </Field>
        <Field id="assignee" label="Assignee">
          <AsyncSelect
            inputId="assignee"
            cacheOptions
            loadOptions={(input: string) => searchPeople(input).then(toOptions)}
            onChange={(option) => lab.report(ID, { assignee: option?.value ?? null })}
          />
        </Field>
        <Field id="ship-country" label="Shipping country">
          <Select
            inputId="ship-country"
            options={toOptions(Object.keys(CITIES))}
            value={shipCountry}
            onChange={(option) => {
              setShipCountry(option)
              setCity(null)
              lab.report(ID, { shipCountry: option?.value ?? null, city: null })
            }}
          />
        </Field>
        <Field id="city" label="City">
          <Select
            inputId="city"
            isDisabled={!shipCountry}
            placeholder={shipCountry ? "Pick a city" : "Choose a country first"}
            options={shipCountry ? toOptions(CITIES[shipCountry.value]) : []}
            value={city}
            onChange={(option) => {
              setCity(option)
              lab.report(ID, { city: option?.value ?? null })
            }}
          />
        </Field>
        <Field id="tags" label="Tags">
          <Select inputId="tags" isMulti options={toOptions(TAGS)} onChange={(options) => lab.report(ID, { tags: options.map((option) => option.value) })} />
        </Field>
      </div>
    </Screen>
  )
}

export { info, SelectsReactSelect as Component }
