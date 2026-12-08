import { SimpleTreeView } from "@mui/x-tree-view/SimpleTreeView"
import { TreeItem } from "@mui/x-tree-view/TreeItem"
import { useState } from "react"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "tree"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 11,
  patternName: "Tree views",
  library: "MUI X Tree View 9 (SimpleTreeView)",
  title: "Documents",
  summary: "An MUI X SimpleTreeView with every branch closed: the children of a closed branch are not in the page until it opens.",
  cases: [
    {
      id: "closed-branch",
      library: "SimpleTreeView, nested closed branches",
      task: "Open the file budget-q4.xlsx in Finance > 2026, and press Open file.",
      check: (s) => same(s.opened, "budget-q4.xlsx", "Opened file"),
    },
  ],
}

function Tree() {
  const [selected, setSelected] = useState<string | null>(null)

  return (
    <Screen title={info.title} summary={info.summary}>
      <div className="two-columns">
        <SimpleTreeView aria-label="Documents" onSelectedItemsChange={(_, id) => setSelected(id)}>
          <TreeItem itemId="finance" label="Finance">
            <TreeItem itemId="finance-2025" label="2025">
              <TreeItem itemId="budget-q4-2025.xlsx" label="budget-q4-2025.xlsx" />
            </TreeItem>
            <TreeItem itemId="finance-2026" label="2026">
              <TreeItem itemId="budget-q3.xlsx" label="budget-q3.xlsx" />
              <TreeItem itemId="budget-q4.xlsx" label="budget-q4.xlsx" />
              <TreeItem itemId="forecast.xlsx" label="forecast.xlsx" />
            </TreeItem>
          </TreeItem>
          <TreeItem itemId="engineering" label="Engineering">
            <TreeItem itemId="specs" label="Specs">
              <TreeItem itemId="api-v2.md" label="api-v2.md" />
            </TreeItem>
            <TreeItem itemId="runbook.md" label="runbook.md" />
          </TreeItem>
          <TreeItem itemId="readme.txt" label="readme.txt" />
        </SimpleTreeView>
        <div className="stack">
          <p>Selected: {selected ?? "nothing"}</p>
          <button className="primary" disabled={!selected} onClick={() => lab.report(ID, { opened: selected })}>
            Open file
          </button>
        </div>
      </div>
    </Screen>
  )
}

export { info, Tree as Component }
