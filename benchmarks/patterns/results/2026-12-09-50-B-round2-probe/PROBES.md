# Probes, 2026-12-09

No model. Each case's script from `cases.mjs` run through `window.agentUI.call("run", ...)` on a fresh load of its screen, then the screen's state check. 58 pass, 4 pass only after a look, 1 partial, 6 fail, of 69.

| Pattern | Screen | Case | Library | Result | First error |
| --- | --- | --- | --- | --- | --- |
| 1 | selects-mantine | read-only | Mantine Select | pass |  |
| 1 | selects-mantine | searchable | Mantine Select searchable | pass |  |
| 1 | selects-mantine | async | Mantine Autocomplete, async | pass |  |
| 1 | selects-mantine | dependent | Mantine Select, dependent | pass |  |
| 1 | selects-react-select | read-only | react-select isSearchable=false | pass |  |
| 1 | selects-react-select | searchable | react-select | pass |  |
| 1 | selects-react-select | async | react-select AsyncSelect | pass |  |
| 1 | selects-react-select | dependent | react-select, dependent | fail | Line 1: choose "Shipping country" failed: The element to be cleared could not be focused. |
| 1 | selects-react-select | multi | react-select isMulti | pass |  |
| 1 | selects-mui | read-only | MUI Select | pass |  |
| 1 | selects-mui | searchable | MUI Autocomplete | pass |  |
| 1 | selects-mui | async | MUI Autocomplete, async | pass |  |
| 1 | selects-mui | virtualized | MUI Autocomplete + react-window | pass |  |
| 2 | tables-mui-x | inline-edit | DataGrid editable cell | pass |  |
| 2 | tables-mui-x | selection | DataGrid checkboxSelection | pass |  |
| 2 | tables-mui-x | row-action | DataGrid actions column (menu) | pass |  |
| 2 | tables-mui-x | sort | DataGrid column sort | pass |  |
| 2 | tables-tanstack | inline-edit | TanStack editable cell (input) | pass | Line 1: fill "TASK-8004 > Estimate (h)" failed: The element to be cleared could not be focused. |
| 2 | tables-tanstack | selection | Radix Checkbox per row | pass |  |
| 2 | tables-tanstack | row-action | Radix DropdownMenu per row, page 5 | pass |  |
| 2 | tables-tanstack | sort | header sort button | pass |  |
| 3 | dates-mui | typed-segmented | MUI DatePicker (sectioned field) | pass |  |
| 3 | dates-mui | calendar-only | MUI MobileDatePicker | pass |  |
| 3 | dates-mui | time | MUI TimePicker | pass |  |
| 3 | dates-react-aria | segmented | React Aria DatePicker | pass |  |
| 3 | dates-react-aria | range | React Aria DateRangePicker | pass |  |
| 3 | dates-react-aria | time | React Aria TimeField | pass |  |
| 3 | dates-mantine | typed | Mantine DateInput | fail | Line 1: fill "Birthday" failed: filling "Birthday" didn't take: it reads "12/04/19901990-04-12". On screen now, appeared in this call: button "button 1", button "December 199019", button "button 2", button "29 November 1 |
| 3 | dates-mantine | calendar-only | Mantine DatePickerInput | pass |  |
| 3 | dates-mantine | range | Mantine DatePickerInput type=range | pass |  |
| 3 | dates-mantine | time | Mantine TimeInput | pass |  |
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
| 6 | sliders | radix | Radix Slider | pass |  |
| 6 | sliders | radix-range | Radix Slider, two thumbs | pass |  |
| 6 | sliders | mui | MUI Slider, step 10 | pass |  |
| 6 | sliders | mantine | Mantine Slider | pass |  |
| 6 | sliders | native | input type=range | pass |  |
| 7 | drag-and-drop | sortable | dnd-kit sortable | pass |  |
| 7 | drag-and-drop | kanban | dnd-kit core, droppable columns | pass |  |
| 8 | editors | tiptap | Tiptap (ProseMirror) | pass |  |
| 8 | editors | lexical | Lexical | pass |  |
| 8 | editors | codemirror | CodeMirror 6 | pass |  |
| 9 | overlays | dialog | Radix Dialog | pass after a look | Line 1: fill "Display name" failed: nothing on the page is called "Display name". |
| 9 | overlays | stacked | Radix Dialog inside a Dialog | pass |  |
| 9 | overlays | drawer | MUI Drawer | pass |  |
| 9 | overlays | popover | Radix Popover | pass |  |
| 9 | overlays | toast-action | sonner toast action | pass |  |
| 10 | wizard | complete | react-hook-form, linear steps | pass after a look | Line 6: press "Next" failed: pressing "Next" didn't go on: the page stayed as it was, with an invalid field: "Date of birth" says "Use DD/MM/YYYY". On screen now, appeared in this call: field "Date of birth Use DD/MM/YYY |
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
