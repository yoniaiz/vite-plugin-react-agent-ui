import { DataGrid, GridActionsCell, GridActionsCellItem, type GridColDef, type GridRowSelectionModel, type GridSortModel } from "@mui/x-data-grid"
import { useState } from "react"
import { makeOrders, type Order } from "../data/orders.ts"
import { lab, same, type ScreenInfo } from "../lab.ts"
import { Screen } from "../Screen.tsx"

const ID = "tables-mui-x"

const info: Omit<ScreenInfo, "path"> = {
  id: ID,
  pattern: 2,
  patternName: "Data tables",
  library: "MUI X DataGrid 9 (community)",
  title: "Orders",
  summary: "MUI X DataGrid: 60 orders, 10 per page, sortable columns, checkbox selection, a row menu and an editable Amount cell.",
  cases: [
    {
      id: "inline-edit",
      library: "DataGrid editable cell",
      task: "Change the amount of order 1002 to 250.",
      check: (s) => same((s.rows as Order[] | undefined)?.find((row) => row.id === 1002)?.amount, 250, "Order 1002's amount"),
    },
    { id: "selection", library: "DataGrid checkboxSelection", task: "Select orders 1003 and 1007.", check: (s) => same(s.selected, [1003, 1007], "Selected orders") },
    {
      id: "row-action",
      library: "DataGrid actions column (menu)",
      task: "Archive order 1046.",
      check: (s) => same((s.rows as Order[] | undefined)?.filter((row) => row.archived).map((row) => row.id), [1046], "Archived orders"),
    },
    { id: "sort", library: "DataGrid column sort", task: "Sort the orders by Amount, highest first.", check: (s) => same(s.sort, [{ field: "amount", sort: "desc" }], "Sort") },
  ],
}

function TablesMUIX() {
  const [rows, setRows] = useState(makeOrders)

  const update = (next: Order[]) => {
    setRows(next)
    lab.report(ID, { rows: next })
  }

  const columns: GridColDef<Order>[] = [
    { field: "id", headerName: "Order", width: 100 },
    { field: "customer", headerName: "Customer", flex: 1 },
    { field: "amount", headerName: "Amount", type: "number", width: 120, editable: true },
    { field: "status", headerName: "Status", width: 120 },
    { field: "archived", headerName: "Archived", type: "boolean", width: 100 },
    {
      field: "actions",
      type: "actions",
      headerName: "Actions",
      width: 90,
      renderCell: (params) => (
        <GridActionsCell {...params}>
          <GridActionsCellItem label="Archive" showInMenu onClick={() => update(rows.map((row) => (row.id === params.id ? { ...row, archived: true } : row)))} />
          <GridActionsCellItem label="Duplicate" showInMenu onClick={() => update([...rows, { ...params.row, id: Math.max(...rows.map((row) => row.id)) + 1 }])} />
        </GridActionsCell>
      ),
    },
  ]

  return (
    <Screen title={info.title} summary={info.summary}>
      <div style={{ height: 640, width: "100%" }}>
        <DataGrid
          rows={rows}
          columns={columns}
          checkboxSelection
          disableRowSelectionOnClick
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          pageSizeOptions={[10]}
          processRowUpdate={(row) => {
            update(rows.map((item) => (item.id === row.id ? row : item)))
            return row
          }}
          onRowSelectionModelChange={(model: GridRowSelectionModel) => lab.report(ID, { selected: [...model.ids].map(Number).sort((a, b) => a - b) })}
          onSortModelChange={(model: GridSortModel) => lab.report(ID, { sort: model })}
        />
      </div>
    </Screen>
  )
}

export { info, TablesMUIX as Component }
