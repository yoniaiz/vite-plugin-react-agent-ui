# Probes, 2026-12-07

No model. Each case's script from `cases.mjs` run through `window.agentUI.call("run", ...)` on a fresh load of its screen, then the screen's state check. 24 pass, 4 pass only after a look, 3 partial, 38 fail, of 69.

| Pattern | Screen | Case | Library | Result | First error |
| --- | --- | --- | --- | --- | --- |
| 1 | selects-mantine | read-only | Mantine Select | pass |  |
| 1 | selects-mantine | searchable | Mantine Select searchable | pass |  |
| 1 | selects-mantine | async | Mantine Autocomplete, async | fail | Line 1: choose "Assignee" failed: in "Assignee" there is no option "Grace Hopper". On screen now, around it: select "Assignee" = ""; its text reads "Assignee". |
| 1 | selects-mantine | dependent | Mantine Select, dependent | pass |  |
| 1 | selects-react-select | read-only | react-select isSearchable=false | fail | Line 1: choose "Plan" failed: in "Plan" there is no option "Team". On screen now, around it: select "Plan" = "Select...". |
| 1 | selects-react-select | searchable | react-select | pass |  |
| 1 | selects-react-select | async | react-select AsyncSelect | fail | Line 1: choose "Assignee" failed: in "Assignee" there is no option "Grace Hopper". On screen now, around it: select "Assignee" = "Select..."; its text reads "Assignee Select...". |
| 1 | selects-react-select | dependent | react-select, dependent | pass |  |
| 1 | selects-react-select | multi | react-select isMulti | pass |  |
| 1 | selects-mui | read-only | MUI Select | pass |  |
| 1 | selects-mui | searchable | MUI Autocomplete | pass |  |
| 1 | selects-mui | async | MUI Autocomplete, async | pass |  |
| 1 | selects-mui | virtualized | MUI Autocomplete + react-window | pass |  |
| 2 | tables-mui-x | inline-edit | DataGrid editable cell | fail | Line 1: fill "1002 > Amount" failed: nothing is called "1002 > Amount": the menu "more" holds "Archive", "Duplicate". On screen now, appeared in this call: menu item "more > Archive", menu item "more > Duplicate". |
| 2 | tables-mui-x | selection | DataGrid checkboxSelection | pass after a look | Line 1: toggle "1003 > Select row" failed: nothing is called "1003 > Select row": the menu "more" holds "Archive", "Duplicate". On screen now, around it: checkbox "1003 Katherine Johnson 114 Refunded no" = off, button "1 |
| 2 | tables-mui-x | row-action | DataGrid actions column (menu) | fail | Line 1: press "1046 > Archive" failed: nothing is called "1046 > Archive": the menu "more" holds "Archive", "Duplicate". On screen now, appeared in this call: checkbox "1001 Ada Lovelace 40 Paid no" = off, button "1001 A |
| 2 | tables-mui-x | sort | DataGrid column sort | fail |  |
| 2 | tables-tanstack | inline-edit | TanStack editable cell (input) | pass |  |
| 2 | tables-tanstack | selection | Radix Checkbox per row | fail | Line 1: toggle "TASK-8002 > Select row" failed: nothing is called "TASK-8002 > Select row": the menu "Open menu ⋯" holds "Copy task ID", "Archive". On screen now, around it: checkbox "TASK-8002 Write onboarding In progre |
| 2 | tables-tanstack | row-action | Radix DropdownMenu per row, page 5 | fail | Line 1: press "TASK-8047 > Archive" failed: nothing on the page is called "TASK-8047 > Archive". |
| 2 | tables-tanstack | sort | header sort button | pass |  |
| 3 | dates-mui | typed-segmented | MUI DatePicker (sectioned field) | fail | Line 1: fill "Start date" failed: button "Choose date" can't fill. On screen now, around it: number field "Start date > Month" = "Empty", number field "Start date > Day" = "Empty", number field "Start date > Year" = "Emp |
| 3 | dates-mui | calendar-only | MUI MobileDatePicker | fail | Line 1: fill "Delivery date" failed: button "Choose date" can't fill. On screen now, around it: number field "Delivery date > Month" = "Empty", number field "Delivery date > Day" = "Empty", number field "Delivery date >  |
| 3 | dates-mui | time | MUI TimePicker | fail | Line 1: fill "Meeting time" failed: button "Choose time" can't fill. On screen now, around it: number field "Meeting time > Hours" = "Empty", number field "Meeting time > Minutes" = "Empty", number field "Meeting time >  |
| 3 | dates-react-aria | segmented | React Aria DatePicker | fail | Line 1: fill "Check-in" failed: "Check-in" fits 3 controls: number field "Check-in > month, Check-in", number field "Check-in > day, Check-in", number field "Check-in > year, Check-in". Name it by its target, like "Check |
| 3 | dates-react-aria | range | React Aria DateRangePicker | fail | Line 1: fill "Trip dates" failed: "Trip dates" fits 6 controls: number field "Trip dates > month, Start Date, Trip dates", number field "Trip dates > day, Start Date, Trip dates", number field "Trip dates > year, Start D |
| 3 | dates-react-aria | time | React Aria TimeField | pass after a look | Line 1: fill "Alarm" failed: "Alarm" fits 3 controls: number field "Alarm > hour, Alarm", number field "Alarm > minute, Alarm", number field "Alarm > AM/PM, Alarm". Name it by its target, like "Alarm > hour, Alarm". |
| 3 | dates-mantine | typed | Mantine DateInput | pass |  |
| 3 | dates-mantine | calendar-only | Mantine DatePickerInput | fail | Line 1: fill "Due date" failed: button "Due date" can't fill. On screen now, around it: button "Due date"; its text reads "Due date". |
| 3 | dates-mantine | range | Mantine DatePickerInput type=range | fail | Line 1: fill "Vacation" failed: button "Vacation" can't fill. On screen now, around it: button "Vacation"; its text reads "Vacation". |
| 3 | dates-mantine | time | Mantine TimeInput | fail | Line 1: fill "Reminder time" failed: nothing on the page is called "Reminder time". |
| 4 | lists-tanstack-virtual | unrendered-row | TanStack Virtual list | fail | Line 1: press "Margaret Lopez > Star" failed: nothing on the page is called "Margaret Lopez > Star". |
| 4 | lists-react-window | unrendered-row | react-window List | fail | Line 1: press "INV-12345 > Mark paid" failed: nothing on the page is called "INV-12345 > Mark paid". |
| 4 | lists-feed | infinite-scroll | IntersectionObserver feed | fail | Line 1: press "Post #87 > Like" failed: nothing on the page is called "Post #87 > Like". |
| 4 | lists-feed | load-more | Load more button | fail | Line 1: press "Comment #45 > Report" failed: nothing on the page is called "Comment #45 > Report". |
| 5 | menus-radix | hover-opacity | CSS opacity:0 until :hover | pass |  |
| 5 | menus-radix | hover-display | CSS display:none until :hover | fail | Line 1: press "budget.xlsx > Share" failed: nothing is called "budget.xlsx > Share": the menu "More actions" holds "Rename", "Move to ▸". On screen now, around it: button "budget.xlsx 640 KB Inbox > Download", button "bu |
| 5 | menus-radix | submenu | Radix DropdownMenu Sub | fail | Line 1: press "notes.txt > Move to > Archive" failed: nothing is called "notes.txt > Move to > Archive": the menu "More actions" holds "Rename", "Move to ▸". On screen now, around it: button "notes.txt 4 KB Inbox > Downl |
| 5 | menus-radix | context-menu | Radix ContextMenu (right click) | fail | Line 1: press "logo.png > Duplicate" failed: nothing is called "logo.png > Duplicate": the menu "More actions" holds "Rename", "Move to ▸". On screen now, around it: button "logo.png 88 KB Inbox > Download", button "logo |
| 5 | menus-mui | hover-js | rendered on onMouseEnter | fail | Line 1: press "Grace Hopper > Pin" failed: nothing on the page is called "Grace Hopper > Pin". |
| 5 | menus-mui | context-menu | MUI Menu on onContextMenu | fail | Line 1: press "Team note > Highlight" failed: nothing on the page is called "Team note > Highlight". |
| 6 | sliders | radix | Radix Slider | fail | Line 1: fill "Volume" failed: clear()` is only supported on editable elements. |
| 6 | sliders | radix-range | Radix Slider, two thumbs | fail | Line 1: fill "Minimum price" failed: clear()` is only supported on editable elements. |
| 6 | sliders | mui | MUI Slider, step 10 | pass |  |
| 6 | sliders | mantine | Mantine Slider | fail | Line 1: fill "Opacity" failed: clear()` is only supported on editable elements. |
| 6 | sliders | native | input type=range | pass |  |
| 7 | drag-and-drop | sortable | dnd-kit sortable | fail |  |
| 7 | drag-and-drop | kanban | dnd-kit core, droppable columns | fail |  |
| 8 | editors | tiptap | Tiptap (ProseMirror) | pass |  |
| 8 | editors | lexical | Lexical | pass |  |
| 8 | editors | codemirror | CodeMirror 6 | fail | Line 1: fill "Config" failed: filling "Config" didn't take: it reads "{"retries": 3}{"retries": 1}". On screen now, around it: field "Config" = "{"retries": 3}{"retries": 1}"; its text reads "Config". |
| 9 | overlays | dialog | Radix Dialog | pass after a look | Line 1: fill "Display name" failed: nothing on the page is called "Display name". |
| 9 | overlays | stacked | Radix Dialog inside a Dialog | pass |  |
| 9 | overlays | drawer | MUI Drawer | pass |  |
| 9 | overlays | popover | Radix Popover | pass |  |
| 9 | overlays | toast-action | sonner toast action | fail | Line 2: press "Undo" failed: nothing on the page is called "Undo". The step before it is done and stays done: send a script with only what is left. |
| 10 | wizard | complete | react-hook-form, linear steps | pass after a look | Line 7: press "Submit" failed: nothing on the page is called "Submit". On screen now, appeared in this call: field "Date of birth Use DD/MM/YYYY" = "1990-04-12", field "Phone" = "555-0100", button "Back". The 6 steps bef |
| 11 | tree | closed-branch | SimpleTreeView, nested closed branches | fail | Line 1: press "Finance > 2026 > budget-q4.xlsx" failed: nothing on the page is called "Finance > 2026 > budget-q4.xlsx". |
| 12 | upload | remove | list of attached files | pass |  |
| 12 | upload | choose-file | react-dropzone input type=file | partial | Line 1: fill "Drag files here, or click to choose files" failed: nothing on the page is called "Drag files here, or click to choose files". |
| 13 | command-palette | shortcut-only | cmdk Command.Dialog (⌘K) | fail | Line 1: press "Toggle dark mode" failed: nothing on the page is called "Toggle dark mode". |
| 14 | live-list | moving-rows | rows inserted above while acting | pass |  |
| 14 | live-list | server-revert | a change the server undoes | partial | Line 1: toggle "A-102 > Rush" failed: nothing on the page is called "A-102 > Rush". On screen now, appeared in this call: checkbox "A-109 Osaka" = off, button "A-109 Osaka > Acknowledge". |
| 15 | canvas-chart | read-canvas-data | Chart.js canvas | fail | Line 1: no data on the page matches "revenue". Data here: none. |
| 16 | color-picker | hex-field | react-colorful HexColorInput | pass |  |
| 17 | frames | same-origin | same-origin iframe | fail | Line 1: toggle "Newsletter" failed: nothing on the page is called "Newsletter". |
| 17 | frames | cross-origin | cross-origin iframe | partial | Line 1: fill "Card number" failed: nothing on the page is called "Card number". |
| 18 | web-component | shadow-buttons | buttons in an open shadow root | fail | Line 1: press "4 stars" failed: nothing on the page is called "4 stars". |
| 18 | web-component | shadow-input | input in an open shadow root | fail | Line 1: fill "Review title" failed: nothing on the page is called "Review title". |
