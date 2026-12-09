# Probes, 2026-12-09

No model. Each case's script from `cases.mjs` run through `window.agentUI.call("run", ...)` on a fresh load of its screen, then the screen's state check. 40 pass, 6 pass only after a look, 1 partial, 22 fail, of 69.

| Pattern | Screen | Case | Library | Result | First error |
| --- | --- | --- | --- | --- | --- |
| 1 | selects-mantine | read-only | Mantine Select | pass | Line 1: choose "Plan" failed: calling onChange on the component around "Plan" with "Team" didn't hold. On screen now, around it: select "Plan" = ""; its text reads "Plan". |
| 1 | selects-mantine | searchable | Mantine Select searchable | pass | Line 1: choose "Country" failed: calling onChange on the component around "Country" with "Portugal" didn't hold. On screen now, around it: select "Country" = ""; its text reads "Country". |
| 1 | selects-mantine | async | Mantine Autocomplete, async | fail | Line 1: choose "Assignee" failed: no component around select "Assignee" holds a value and a change callback that fit. On screen now, around it: select "Assignee" = ""; its text reads "Assignee". |
| 1 | selects-mantine | dependent | Mantine Select, dependent | pass |  |
| 1 | selects-react-select | read-only | react-select isSearchable=false | pass |  |
| 1 | selects-react-select | searchable | react-select | pass |  |
| 1 | selects-react-select | async | react-select AsyncSelect | fail | Line 1: choose "Assignee" failed: no component around select "Assignee" holds a value and a change callback that fit. On screen now, around it: select "Assignee" = "Select..."; its text reads "Assignee Select...". |
| 1 | selects-react-select | dependent | react-select, dependent | fail | Line 1: choose "Shipping country" failed: calling onChange on the component around "Shipping country" with {"value":"Japan","label":"Japan"} didn't hold. |
| 1 | selects-react-select | multi | react-select isMulti | fail | Line 1: choose "Tags" failed: calling onChange on the component around "Tags" with {"value":"Urgent","label":"Urgent"} didn't hold; the callback threw: options.map is not a function; options.map is not a function. On scr |
| 1 | selects-mui | read-only | MUI Select | pass |  |
| 1 | selects-mui | searchable | MUI Autocomplete | pass | Line 1: choose "Country" failed: calling onChange on the component around "Country" with "Portugal" didn't hold. On screen now, around it: select "Country" = "", button "Country > Open"; its text reads "Country". |
| 1 | selects-mui | async | MUI Autocomplete, async | fail | Line 1: choose "Assignee" failed: no component around select "Assignee" holds a value and a change callback that fit. On screen now, around it: select "Assignee" = "", button "Assignee > Open"; its text reads "Assignee". |
| 1 | selects-mui | virtualized | MUI Autocomplete + react-window | pass | Line 1: choose "Ledger account" failed: calling onChange on the component around "Ledger account" with "Account 1542" didn't hold. On screen now, around it: select "Ledger account" = "", button "Ledger account > Open"; i |
| 2 | tables-mui-x | inline-edit | DataGrid editable cell | fail | Line 1: fill "1002 > Amount" failed: no component around cell "Amount" holds a value and a change callback that fit. On screen now, around it: checkbox "1002 Ken Thompson 77 Pending no > Select row" = off, button "1002 K |
| 2 | tables-mui-x | selection | DataGrid checkboxSelection | fail | Line 1: toggle "1003 > Select row" failed: calling onChange on the component around "Select row" with true didn't hold. On screen now, around it: checkbox "Unselect row" = on, button "1003 Katherine Johnson 114 Refunded  |
| 2 | tables-mui-x | row-action | DataGrid actions column (menu) | pass |  |
| 2 | tables-mui-x | sort | DataGrid column sort | pass |  |
| 2 | tables-tanstack | inline-edit | TanStack editable cell (input) | pass | Line 1: fill "TASK-8004 > Estimate (h)" failed: "Estimate (h)" took "12" through its component's onChange, but went back when the field was left. On screen now, appeared in this call: checkbox "Select all" = off, button  |
| 2 | tables-tanstack | selection | Radix Checkbox per row | fail | Line 1: toggle "TASK-8002 > Select row" failed: calling onCheckedChange on the component around "Select row" with true didn't hold. On screen now, appeared in this call: checkbox "Select all" = "mixed", button "Title ⇅", |
| 2 | tables-tanstack | row-action | Radix DropdownMenu per row, page 5 | pass |  |
| 2 | tables-tanstack | sort | header sort button | pass |  |
| 3 | dates-mui | typed-segmented | MUI DatePicker (sectioned field) | pass after a look | Line 1: fill "Start date" failed: calling onChange on the component around "Start date" with "2027-03-15" didn't hold; the callback threw: Cannot read properties of undefined (reading 'value'). On screen now, around it:  |
| 3 | dates-mui | calendar-only | MUI MobileDatePicker | pass after a look | Line 1: fill "Delivery date" failed: calling onChange on the component around "Delivery date" with "2027-01-20" didn't hold; the callback threw: Cannot read properties of undefined (reading 'value'). On screen now, aroun |
| 3 | dates-mui | time | MUI TimePicker | pass after a look | Line 1: fill "Meeting time" failed: calling onChange on the component around "Meeting time" with "2:30 PM" didn't hold; the callback threw: Cannot read properties of undefined (reading 'value'). On screen now, around it: |
| 3 | dates-react-aria | segmented | React Aria DatePicker | pass | Line 1: fill "Check-in" failed: calling onChange on the component around "Check-in" with "2027-03-15" didn't hold. On screen now, around it: date field "Check-in", button "Check-in > Calendar Check-in"; its text reads "C |
| 3 | dates-react-aria | range | React Aria DateRangePicker | fail | Line 1: fill "Trip dates" failed: calling onChange on the component around "Trip dates" with "2027-04-01 to 2027-04-10" didn't hold; the callback threw: Cannot read properties of undefined (reading 'toString'); Cannot re |
| 3 | dates-react-aria | time | React Aria TimeField | fail | Line 1: fill "Alarm" failed: calling onChange on the component around "Alarm" with "7:45 AM" didn't hold. On screen now, around it: time field "Alarm"; its text reads "Alarm". |
| 3 | dates-mantine | typed | Mantine DateInput | pass | Line 1: fill "Birthday" failed: "Birthday" took "1990-04-12" through its component's onChange, but went back when the field was left. On screen now, appeared in this call: button "button 1", button "April 1990", button " |
| 3 | dates-mantine | calendar-only | Mantine DatePickerInput | fail | Line 1: fill "Due date" failed: calling onChange on the component around "Due date" with "2027-02-14" didn't hold. On screen now, around it: button "Due date"; its text reads "Due date". |
| 3 | dates-mantine | range | Mantine DatePickerInput type=range | fail | Line 1: fill "Vacation" failed: calling onChange on the component around "Vacation" with "2027-07-01 – 2027-07-14" didn't hold. On screen now, around it: button "Vacation"; its text reads "Vacation". |
| 3 | dates-mantine | time | Mantine TimeInput | pass | Line 1: fill "Reminder time" failed: calling onChange on the component around "Reminder time" with "09:30" didn't hold. On screen now, around it: field "Reminder time" = ""; its text reads "Reminder time". |
| 4 | lists-tanstack-virtual | unrendered-row | TanStack Virtual list | pass |  |
| 4 | lists-react-window | unrendered-row | react-window List | pass |  |
| 4 | lists-feed | infinite-scroll | IntersectionObserver feed | pass |  |
| 4 | lists-feed | load-more | Load more button | pass |  |
| 5 | menus-radix | hover-opacity | CSS opacity:0 until :hover | pass |  |
| 5 | menus-radix | hover-display | CSS display:none until :hover | fail | Line 1: press "budget.xlsx > Share" failed: nothing is called "budget.xlsx > Share": "Share" in "budget.xlsx 640 KB Inbox" shows only while a mouse is over it (a CSS :hover rule), which no script can do, so it can't be r |
| 5 | menus-radix | submenu | Radix DropdownMenu Sub | pass |  |
| 5 | menus-radix | context-menu | Radix ContextMenu (right click) | pass |  |
| 5 | menus-mui | hover-js | rendered on onMouseEnter | pass |  |
| 5 | menus-mui | context-menu | MUI Menu on onContextMenu | pass |  |
| 6 | sliders | radix | Radix Slider | fail | Line 1: fill "Volume" failed: no component around slider "Volume" holds a value and a change callback that fit. On screen now, around it: slider "Volume" = "30"; its text reads "Volume: 30". |
| 6 | sliders | radix-range | Radix Slider, two thumbs | fail | Line 1: fill "Price range" failed: no component around slider "Minimum price" holds a value and a change callback that fit. On screen now, around it: slider "Minimum price" = "10", slider "Maximum price" = "90"; its text |
| 6 | sliders | mui | MUI Slider, step 10 | pass |  |
| 6 | sliders | mantine | Mantine Slider | pass |  |
| 6 | sliders | native | input type=range | pass |  |
| 7 | drag-and-drop | sortable | dnd-kit sortable | pass |  |
| 7 | drag-and-drop | kanban | dnd-kit core, droppable columns | pass |  |
| 8 | editors | tiptap | Tiptap (ProseMirror) | fail | Line 1: fill "Description" failed: no component around field "Description" holds a value and a change callback that fit. On screen now, around it: field "Description" = "A short description of the product.". |
| 8 | editors | lexical | Lexical | fail | Line 1: fill "Notes" failed: no component around field "Notes" holds a value and a change callback that fit. On screen now, around it: field "Notes" = "Ask about the spring catalogue."; its text reads "Notes". |
| 8 | editors | codemirror | CodeMirror 6 | fail | Line 1: fill "Config" failed: calling onChange on the component around "Config" with "{\"retries\": 3}" didn't hold. On screen now, around it: field "Config" = "{"retries": 1}"; its text reads "Config". |
| 9 | overlays | dialog | Radix Dialog | pass after a look | Line 1: fill "Display name" failed: nothing on the page is called "Display name". |
| 9 | overlays | stacked | Radix Dialog inside a Dialog | pass |  |
| 9 | overlays | drawer | MUI Drawer | pass |  |
| 9 | overlays | popover | Radix Popover | pass |  |
| 9 | overlays | toast-action | sonner toast action | pass |  |
| 10 | wizard | complete | react-hook-form, linear steps | fail | Line 1: fill "Full name" failed: calling onChange on the component around "Full name" with "Ada Lovelace" didn't hold. On screen now, around it: field "Full name" = ""; its text reads "Full name". |
| 11 | tree | closed-branch | SimpleTreeView, nested closed branches | pass |  |
| 12 | upload | remove | list of attached files | pass |  |
| 12 | upload | choose-file | react-dropzone input type=file | pass | Line 1: fill "Drag files here, or click to choose files" failed: file picker "Drag files here, or click to choose files" needs a person: choosing a file opens the system's file picker, which a page can't do for you. Ask  |
| 13 | command-palette | shortcut-only | cmdk Command.Dialog (⌘K) | pass after a look | Line 1: press "Toggle dark mode" failed: nothing on the page is called "Toggle dark mode". The page shows keyboard shortcuts: the keys "⌘ K" are shown in "Press ⌘ K to open the command menu.". |
| 14 | live-list | moving-rows | rows inserted above while acting | pass |  |
| 14 | live-list | server-revert | a change the server undoes | pass | A change didn't hold: "A-102 Berlin > Rush" went back to off after step 1 set it to on. The page undid it a moment later, so it isn't done. |
| 15 | canvas-chart | read-canvas-data | Chart.js canvas | pass after a look |  |
| 16 | color-picker | hex-field | react-colorful HexColorInput | pass |  |
| 17 | frames | same-origin | same-origin iframe | fail | Line 1: toggle "Newsletter" failed: nothing on the page is called "Newsletter". |
| 17 | frames | cross-origin | cross-origin iframe | partial | Line 1: fill "Card number" failed: nothing on the page is called "Card number". |
| 18 | web-component | shadow-buttons | buttons in an open shadow root | fail | Line 1: press "4 stars" failed: nothing on the page is called "4 stars". |
| 18 | web-component | shadow-input | input in an open shadow root | fail | Line 1: fill "Review title" failed: nothing on the page is called "Review title". |
