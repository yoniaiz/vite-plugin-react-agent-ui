import "@mantine/core/styles.css"
import { Autocomplete, MantineProvider, Menu, MultiSelect, Pagination, Select, Table, Button } from "@mantine/core"
import * as React from "react"
import { createRoot } from "react-dom/client"

const LANGUAGES = ["English", "Deutsch", "Français", "Español", "עברית"]
const OPTIONS = ["Leave at door", "Ring the bell", "Call on arrival", "Signature required"]
const PAGE_SIZE = 5
const ZONES = Array.from({ length: 300 }, (_, index) => `Zone ${index + 1}`)
const ZONE_HEIGHT = 30
const ZONE_WINDOW = 200
const orders = Array.from({ length: 30 }, (_, index) => ({ id: 1001 + index, city: index % 3 ? "Paris" : "Berlin" }))

function Orders() {
  const [page, setPage] = React.useState(1)
  const [rows, setRows] = React.useState(orders)
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return (
    <section aria-label="Orders">
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Order</Table.Th>
            <Table.Th>City</Table.Th>
            <Table.Th>Actions</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {shown.map((order) => (
            <Table.Tr key={order.id}>
              <Table.Td>{order.id}</Table.Td>
              <Table.Td>{order.city}</Table.Td>
              <Table.Td>
                <Button size="xs" onClick={() => setRows((all) => all.filter((row) => row.id !== order.id))}>
                  Delete order
                </Button>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <Pagination total={Math.ceil(rows.length / PAGE_SIZE)} value={page} onChange={setPage} />
      <output data-testid="orders">{rows.map((row) => row.id).join(",")}</output>
    </section>
  )
}

function Projects() {
  const [projects, setProjects] = React.useState(["Alpha", "Beta"])
  return (
    <section aria-label="Projects">
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Project</Table.Th>
            <Table.Th>Actions</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {projects.map((name) => (
            <Table.Tr key={name}>
              <Table.Td>{name}</Table.Td>
              <Table.Td>
                <Menu>
                  <Menu.Target>
                    <Button size="xs" aria-label={`Actions for ${name}`}>
                      ...
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item>Rename project</Menu.Item>
                    <Menu.Item data-agent-confirm="This archives the project" onClick={() => setProjects((all) => all.filter((one) => one !== name))}>
                      Archive project
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <output data-testid="projects">{projects.join(",")}</output>
    </section>
  )
}

function TimeZone() {
  const [open, setOpen] = React.useState(false)
  const [zone, setZone] = React.useState("Zone 1")
  const [top, setTop] = React.useState(0)
  const first = Math.floor(top / ZONE_HEIGHT)
  const shown = ZONES.slice(first, first + Math.ceil(ZONE_WINDOW / ZONE_HEIGHT) + 1)
  return (
    <div onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
      <span id="zone-label">Time zone</span>
      <button type="button" role="combobox" aria-labelledby="zone-label" aria-haspopup="listbox" aria-expanded={open} aria-controls="zones" onClick={() => setOpen(!open)}>
        {zone}
      </button>
      {open && (
        <div id="zones" role="listbox" aria-labelledby="zone-label" style={{ height: ZONE_WINDOW, overflowY: "auto" }} onScroll={(event) => setTop(event.currentTarget.scrollTop)}>
          <div style={{ height: ZONES.length * ZONE_HEIGHT, position: "relative" }}>
            {shown.map((name, index) => (
              <div
                key={name}
                role="option"
                aria-selected={name === zone}
                aria-setsize={ZONES.length}
                aria-posinset={first + index + 1}
                style={{ position: "absolute", top: (first + index) * ZONE_HEIGHT, height: ZONE_HEIGHT }}
                onClick={() => (setZone(name), setOpen(false))}
              >
                {name}
              </div>
            ))}
          </div>
        </div>
      )}
      <output data-testid="zone">{zone}</output>
    </div>
  )
}

function Screen() {
  const [language, setLanguage] = React.useState<string | null>("English")
  const [typedLanguage, setTypedLanguage] = React.useState<string | null>("English")
  const [level, setLevel] = React.useState<string | null>("Warnings")
  const [options, setOptions] = React.useState<string[]>(["Ring the bell"])
  const [searchOptions, setSearchOptions] = React.useState<string[]>([])
  return (
    <main style={{ padding: 8 }}>
      <Select label="Language" data={LANGUAGES} value={language} onChange={setLanguage} />
      <Select label="Typed language" searchable data={LANGUAGES} value={typedLanguage} onChange={setTypedLanguage} />
      <Select label="Log level" data={["Errors", "Warnings", "Info", "Verbose"]} value={level} onChange={setLevel} />
      <MultiSelect label="Delivery options" data={OPTIONS} value={options} onChange={setOptions} />
      <MultiSelect label="Searchable options" searchable data={OPTIONS} value={searchOptions} onChange={setSearchOptions} />
      <Autocomplete label="City" data={["Berlin", "Paris", "Rome"]} />
      <TimeZone />
      <label>
        Region
        <select defaultValue="North">
          <option>North</option>
          <option>South</option>
        </select>
      </label>
      <output data-testid="state">{JSON.stringify({ language, typedLanguage, level, options, searchOptions })}</output>
      <Orders />
      <Projects />
    </main>
  )
}

function mount(root: HTMLElement) {
  createRoot(root).render(
    <MantineProvider>
      <Screen />
    </MantineProvider>
  )
}

export { mount }
