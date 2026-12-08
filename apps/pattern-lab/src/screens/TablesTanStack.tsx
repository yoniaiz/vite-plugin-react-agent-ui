import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"
import { Checkbox, DropdownMenu } from "radix-ui"
import { useState } from "react"
import { makeTasks, type Task } from "../data/orders.ts"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "tables-tanstack"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 2,
  patternName: "Data tables",
  library: "TanStack Table 8 with shadcn/ui markup (Radix)",
  title: "Tasks",
  summary: "shadcn/ui's data table: TanStack Table, sort buttons in the headers, Radix checkboxes, a Radix row menu, Previous/Next paging, and an editable Estimate cell (TanStack's editable-data example).",
  cases: [
    {
      id: "inline-edit",
      library: "TanStack editable cell (input)",
      task: "Set the estimate of TASK-8004 to 12 hours.",
      check: (s) => same((s.rows as Task[] | undefined)?.find((row) => row.id === "TASK-8004")?.estimate, 12, "TASK-8004's estimate"),
    },
    { id: "selection", library: "Radix Checkbox per row", task: "Select TASK-8002 and TASK-8005.", check: (s) => same(s.selected, ["TASK-8002", "TASK-8005"], "Selected tasks") },
    {
      id: "row-action",
      library: "Radix DropdownMenu per row, page 5",
      task: "Archive TASK-8047.",
      check: (s) => same((s.rows as Task[] | undefined)?.filter((row) => row.archived).map((row) => row.id), ["TASK-8047"], "Archived tasks"),
    },
    { id: "sort", library: "header sort button", task: "Sort the tasks by Title, A to Z.", check: (s) => same(s.sort, [{ id: "title", desc: false }], "Sort") },
  ],
}

function EstimateCell({ value, onCommit }: { value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value))
  return <input className="cell-input" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={() => onCommit(Number(draft))} />
}

function TablesTanStack() {
  const [rows, setRows] = useState(makeTasks)
  const [sorting, setSorting] = useState<SortingState>([])
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})

  const update = (next: Task[]) => {
    setRows(next)
    lab.report(ID, { rows: next })
  }

  const columns: ColumnDef<Task>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox.Root
          className="checkbox"
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        >
          <Checkbox.Indicator>✓</Checkbox.Indicator>
        </Checkbox.Root>
      ),
      cell: ({ row }) => (
        <Checkbox.Root className="checkbox" checked={row.getIsSelected()} onCheckedChange={(value) => row.toggleSelected(!!value)} aria-label="Select row">
          <Checkbox.Indicator>✓</Checkbox.Indicator>
        </Checkbox.Root>
      ),
    },
    { accessorKey: "id", header: "Task" },
    {
      accessorKey: "title",
      header: ({ column }) => (
        <button className="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
          Title ⇅
        </button>
      ),
    },
    { accessorKey: "status", header: "Status" },
    { accessorKey: "priority", header: "Priority" },
    {
      accessorKey: "estimate",
      header: "Estimate (h)",
      cell: ({ row }) => (
        <EstimateCell
          value={row.original.estimate}
          onCommit={(estimate) => update(rows.map((item) => (item.id === row.original.id ? { ...item, estimate } : item)))}
        />
      ),
    },
    { id: "archived", header: "Archived", cell: ({ row }) => (row.original.archived ? "Yes" : "") },
    {
      id: "actions",
      cell: ({ row }) => (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger className="ghost icon">
            <span className="sr-only">Open menu</span>⋯
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="menu" align="end">
              <DropdownMenu.Label className="menu-label">Actions</DropdownMenu.Label>
              <DropdownMenu.Item className="menu-item" onSelect={() => navigator.clipboard?.writeText(row.original.id).catch(() => {})}>
                Copy task ID
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="menu-separator" />
              <DropdownMenu.Item className="menu-item" onSelect={() => update(rows.map((item) => (item.id === row.original.id ? { ...item, archived: true } : item)))}>
                Archive
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ),
    },
  ]

  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater
      setSorting(next)
      lab.report(ID, { sort: next })
    },
    onRowSelectionChange: (updater) => {
      const next = typeof updater === "function" ? updater(rowSelection) : updater
      setRowSelection(next)
      lab.report(ID, { selected: Object.keys(next).filter((key) => next[key]).sort() })
    },
    state: { sorting, rowSelection },
  })

  return (
    <Screen title={info.title} summary={info.summary}>
      <table className="table">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th key={header.id}>{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} data-state={row.getIsSelected() ? "selected" : undefined}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="pager">
        <span>
          {table.getFilteredSelectedRowModel().rows.length} of {table.getFilteredRowModel().rows.length} row(s) selected.
        </span>
        <span>
          Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
        </span>
        <button className="outline" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
          Previous
        </button>
        <button className="outline" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
          Next
        </button>
      </div>
    </Screen>
  )
}

export { info, TablesTanStack as Component }
