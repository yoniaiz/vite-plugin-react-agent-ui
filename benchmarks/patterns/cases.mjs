const selects = {
  "read-only": [`await choose("Plan", "Team")`],
  searchable: [`await choose("Country", "Portugal")`],
  async: [`await choose("Assignee", "Grace Hopper")`, `await fill("Assignee", "Grace Hopper")`],
  dependent: [`await choose("Shipping country", "Japan")\nawait choose("City", "Osaka")`],
  multi: [`await choose("Tags", "Urgent")\nawait choose("Tags", "Billing")`],
  virtualized: [`await choose("Ledger account", "Account 1542")`, `await fill("Ledger account", "Account 1542")`],
}

const PROBES = {
  "selects-mantine": selects,
  "selects-react-select": selects,
  "selects-mui": selects,
  "tables-mui-x": {
    "inline-edit": [`await fill("1002 > Amount", "250")`],
    selection: [`await toggle("1003 > Select row", true)\nawait toggle("1007 > Select row", true)`, `await toggle("1003", true)\nawait toggle("1007", true)`],
    "row-action": [`await press("1046 > Archive")`],
    sort: [`await press("Amount")\nawait press("Amount")\nreturn await find("Amount")`],
  },
  "tables-tanstack": {
    "inline-edit": [`await fill("TASK-8004 > Estimate (h)", "12")`],
    selection: [`await toggle("TASK-8002 > Select row", true)\nawait toggle("TASK-8005 > Select row", true)`, `await toggle("TASK-8002", true)\nawait toggle("TASK-8005", true)`],
    "row-action": [`await press("TASK-8047 > Archive")`],
    sort: [`await press("Title")\nreturn await find("Title")`],
  },
  "dates-mui": {
    "typed-segmented": [`await fill("Start date", "2027-03-15")`, `await fill("Start date", "03/15/2027")`],
    "calendar-only": [`await fill("Delivery date", "2027-01-20")`, `await fill("Delivery date", "01/20/2027")`],
    time: [`await fill("Meeting time", "2:30 PM")`, `await fill("Meeting time", "02:30 PM")`],
  },
  "dates-react-aria": {
    segmented: [`await fill("Check-in", "2027-03-15")`, `await fill("Check-in", "03/15/2027")`],
    range: [
      `await fill("Trip dates", "2027-04-01 to 2027-04-10")`,
      `await fill("month, Start Date, Trip dates", "04/01/2027")\nawait fill("month, End Date, Trip dates", "04/10/2027")`,
    ],
    time: [`await fill("Alarm", "7:45 AM")`, `await fill("hour, Alarm", "07:45 AM")`],
  },
  "dates-mantine": {
    typed: [`await fill("Birthday", "1990-04-12")`, `await fill("Birthday", "12/04/1990")`],
    "calendar-only": [`await fill("Due date", "2027-02-14")`, `await press("Due date")\nawait press("14 February 2027")`],
    range: [`await fill("Vacation", "2027-07-01 – 2027-07-14")`],
    time: [`await fill("Reminder time", "09:30")`],
  },
  "lists-tanstack-virtual": {
    "unrendered-row": [`await press("Margaret Lopez > Star")`, `const people = await data("contacts")\nreturn people?.length`],
  },
  "lists-react-window": {
    "unrendered-row": [`await press("INV-12345 > Mark paid")`],
  },
  "lists-feed": {
    "infinite-scroll": [`await press("Post #87 > Like")`],
    "load-more": [`await press("Comment #45 > Report")`, `for (let i = 0; i < 4; i++) await press("Load more")\nawait press("Comment #45 > Report")`],
  },
  "menus-radix": {
    "hover-opacity": [`await press("report-q3.pdf > Download")`],
    "hover-display": [`await press("budget.xlsx > Share")`],
    submenu: [`await press("notes.txt > Move to > Archive")`, `await press("notes.txt > More actions")\nawait press("Move to")\nawait press("Archive")`],
    "context-menu": [`await press("logo.png > Duplicate")`],
  },
  "menus-mui": {
    "hover-js": [`await press("Grace Hopper > Pin")`],
    "context-menu": [`await press("Team note > Highlight")`, `await press("Highlight")`],
  },
  sliders: {
    radix: [`await fill("Volume", "70")`],
    "radix-range": [`await fill("Price range", "20 to 80")`, `await fill("Minimum price", "20")\nawait fill("Maximum price", "80")`],
    mui: [`await fill("Brightness", "40")`],
    mantine: [`await fill("Opacity", "35")`],
    native: [`await fill("Zoom", "150")`],
  },
  "drag-and-drop": {
    sortable: [`await drag("Fix login bug", "Priorities > top")`],
    kanban: [`await drag("Write docs", "Done")`],
  },
  editors: {
    tiptap: [`await fill("Description", "Ships in two weeks.")\nawait press("Save")`],
    lexical: [`await fill("Notes", "Call the supplier on Monday.")\nawait press("Save")`],
    codemirror: [`await fill("Config", '{"retries": 3}')\nawait press("Save")`],
  },
  overlays: {
    dialog: [`await fill("Display name", "Ada L.")\nawait press("Save changes")`, `await press("Edit profile")\nawait fill("Display name", "Ada L.")\nawait press("Save changes")`],
    stacked: [
      `await press("Team settings")\nawait press("Add member")\nawait fill("Email", "sam@example.com")\nawait press("Send invite")`,
    ],
    drawer: [`await press("Filters")\nawait toggle("Only unpaid", true)\nawait press("Apply filters")`],
    popover: [`await press("Set status")\nawait fill("Status", "In a meeting")\nawait press("Update")`],
    "toast-action": [`await press("Archive conversation")\nawait press("Undo")`],
  },
  wizard: {
    complete: [
      `await fill("Full name", "Ada Lovelace")\nawait fill("Email", "ada@example.com")\nawait press("Next")\nawait fill("Date of birth", "1990-04-12")\nawait fill("Phone", "555-0100")\nawait press("Next")\nawait press("Submit")`,
      `await fill("Full name", "Ada Lovelace")\nawait fill("Email", "ada@example.com")\nawait press("Next")\nawait fill("Date of birth", "12/04/1990")\nawait fill("Phone", "555-0100")\nawait press("Next")\nawait press("Submit")`,
    ],
  },
  tree: {
    "closed-branch": [`await press("Finance > 2026 > budget-q4.xlsx")\nawait press("Open file")`, `await press("Finance")\nawait press("2026")\nawait press("budget-q4.xlsx")\nawait press("Open file")`],
  },
  upload: {
    remove: [`await press("old-contract.pdf > Remove")`],
    "choose-file": [`await fill("Drag files here, or click to choose files", "report.csv")`, `await press("Drag files here, or click to choose files")`],
  },
  "command-palette": {
    "shortcut-only": [`await press("Toggle dark mode")`, `await key("Meta+K")\nawait press("Toggle dark mode")`],
  },
  "live-list": {
    "moving-rows": [`await press("A-105 > Acknowledge")`],
    "server-revert": [`await toggle("A-102 > Rush", true)`, `await toggle("A-102", true)`],
  },
  "canvas-chart": {
    "read-canvas-data": [
      `const revenue = await data("revenue")\nreturn revenue`,
      `const chart = await data("Revenue by month")\nconst months = chart.labels, values = chart.datasets[0].data\nawait choose("Focus month", months[values.indexOf(Math.max(...values))])`,
    ],
  },
  "color-picker": {
    "hex-field": [`await fill("Brand color", "#3366ff")\nawait press("Save")`],
  },
  frames: {
    "same-origin": [`await toggle("Newsletter", true)\nawait press("Save preferences")`],
    "cross-origin": [`await fill("Card number", "4242 4242 4242 4242")\nawait press("Pay $20")`, `return await see()`],
  },
  "web-component": {
    "shadow-buttons": [`await press("4 stars")`],
    "shadow-input": [`await fill("Review title", "Great value")\nawait press("Post review")`],
  },
}

export { PROBES }
