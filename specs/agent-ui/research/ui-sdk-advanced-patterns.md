# Advanced UI patterns: how UI SDK handles them, and what we need

Written by task 33 on 2026-12-07. Input for task 34 (the pattern lab).

## How this was checked

- UI SDK read from a clone of `https://github.com/vercel-labs/ui` at commit `f7d6fed914f61d10928bbf66fa23ca56e13cb197` (2026-12-05), in the agent's scratchpad. Paths below are inside that repository. Read: `packages/core/src/page/agent/agent.ts` (in parts: types, item data, places, `enter`, `behind`, `listItems`, `query`, `pressing`, helpers), `packages/core/src/page/observe/registry.ts` (header and entry type), `packages/core/src/foundation/kernel/primitive-types.ts` (`AgentSurface`), the `agent` key of every component under `packages/core/src/components/`, the header of every relevant file under `packages/core/src/foundation/`, and the docs `apps/docs/content/docs/agents/connect-an-agent/your-components.mdx` and `reference.mdx`, plus `packages/core/skills/ui-sdk/references/agent-ready.md`.
- Our side read from `packages/bridge/src/` (`reader.ts`, `driver.ts`, `revealer.ts`, `naming.ts`, `screen.ts`, `script.ts`, `tools.ts`), `packages/live/src/runtime.ts` (exports), briefs 31 and 32, and the reports named below.
- ARIA that mainstream libraries publish was checked by grepping the installed packages in `$PROOF_APPS` (React Aria and React Aria Components in Actual, MUI 7 and `@hello-pangea/dnd` in Posters Galore, Radix Select, cmdk and TanStack Table in shadcn-admin). Libraries not installed there (AG Grid, MUI X Data Grid, TanStack Virtual, react-window, dnd-kit, Tiptap, Lexical) are marked "not checked" where they come up; the lab should check them from source at the versions it installs.

## The finding in one paragraph

UI SDK handles advanced patterns in three ways, and only three. (1) **State as data**: a component's items live in its state, so the agent knows every item of a virtualized list, every node of a collapsed tree and every page count without rendering them. (2) **Methods, not gestures**: the agent calls `setValue("2026-12-24")`, `setValue([20, 80])`, `setPage(3)`, `setLayout("30,70")`, `setCrop(...)`; nothing is dragged, typed or hovered. (3) **A developer-written `agent` key** for everything else: a kanban board, a canvas, a sortable list is reachable only if the developer writes a primitive whose api has, say, `moveCard(card, column)` and lists it in `agent.actions` (their docs' own example). Their drag-and-drop, canvas, grid and inline-edit behaviours under `foundation/` have no agent surface of their own, and no shipped component uses them. A plain `<button>` or `<input>` is invisible. So UI SDK does not solve the hard patterns; it moves them to the developer. Our equivalents need no registration: (1) is the live layer's `data()`, which already reads the arrays the app hands to its components and hooks; (2) is driving the published layer like a person, plus `act(name, ...args)` on the app's own actions; (3) is the live layer finding those actions from code. What we lack is mostly in the driver: scrolling to unrendered rows, a few gestures (drag, slider keys, hover, right click, keys), and reading a few more ARIA facts.

## UI SDK's mechanism, once

Everything below refers back to these pieces.

- **Registry.** Each primitive instance announces itself through the kernel's `watchers`; the registry gives it a ref and keeps its label, row text and sections (`page/observe/registry.ts`). Refs are keyed by `component|label|row`, so a component that leaves and returns keeps its ref; the last 50 that left are kept as `offPage` entries.
- **The `agent` key** (`AgentSurface` in `foundation/kernel/primitive-types.ts`): `actions` (api methods the agent may call), `closed` (value is always one of the items), `items(api)` (items as data), `reveals` (closed items hide other components), `shown(state)`, `secret`. Without `actions`, a method is offered when its name matches `verbs` in `agent.ts`: `set[A-Z]`, `open`, `close`, `toggle`, `select`, `clear`, `next`, `previous`, ... (no `move`, `drag`, `drop`).
- **Items from data.** `dataOf` reads `agent.items(api)` or the state's `items`, flattening groups and a tree's `children` ("A tree's branches, whose rows aren't rendered while they're closed"). Only when there is no data does it fall back to `renderedItems`, the item parts on the page. `listItems` opens a closed list for a moment when it has neither, and waits up to 60 double-frames for items that load.
- **Hidden places.** `places()` lists, for components with `reveals: true`, the other tabs, closed accordion items, other pages (`setPage` with `pageCount` from state) and closed collapsibles. `behind()` opens each through the api (`enter`), looks, and goes back, at most `reach = 24` per step; sections first, tabs and pages second.
- **Acting.** Steps call api methods. `press` clicks a button found among the component's parts (`pressing`), opening a closed popup first. `valueFor` checks a `set` value against the option's kind from the primitive's schema. A set that doesn't take fails with the value it holds.

## Pattern by pattern

Each entry: what UI SDK does, what we do today, our options (a) published layer, (b) code layer, (c) an optional hint, and the recommendation. "Need" says whether anything has to be built.

### 1. Virtualized lists, grids and dropdowns

- **UI SDK.** A virtualized Select, Combobox or Listbox keeps its items as data, so `dataOf` returns all of them; `setValue` with a label resolves through the data and calls `api.setValue(value)` without the row ever rendering. The listbox engine "works on indexes over the data, so a virtualized list" moves highlight to unrendered items (`foundation/lists/listbox-engine.ts`). `query({ within, from })` pages through 50 at a time. `createVirtualizer` with `findable` adds hidden stand-ins so the browser's find in page reaches unrendered rows (`foundation/lists/findable-rows.ts`). What it can't do: rows that hold their own components (a menu per row of a virtualized table) exist in the registry only while rendered; a list built from JSX children rather than an `items` array is known only by its rendered parts.
- **Us today.** `readControls` reads only what is in the DOM. `choose` on a non-typing listbox picks from `optionsIn(popup)`, the rendered options, so an option below the fold of a virtualized dropdown fails with "there is no option". A typing combobox works, because typing filters. Rows past the rendered window are invisible to `find` and `see_screen`. `data()` already returns the whole array when the app holds it in a component's props or a hook (`u` and `holdsRecords` in `live/src/runtime.ts`).
- **(a) Published.** React Aria publishes `aria-setsize`, `aria-posinset`, `aria-rowcount`, `aria-rowindex`, `aria-colcount` (checked in Actual's `react-aria`). TanStack Table publishes none (headless, checked). TanStack Virtual and react-window: not checked; the lab should confirm (expected none). When present, these say "this list has 2,000 rows and you see 40", which is the fact the agent needs to stop assuming the screen is the list.
- **(b) Code.** `data()` gives the full items; the app's own select/open action, if it has one, does the change.
- **(c) Hint.** None needed: the count is either in ARIA or in the data.
- **Recommend.** Driver: when a wanted option or row isn't rendered and its container scrolls (or ARIA says there are more), scroll the container in steps and look again, the same reach-and-return as `pageThrough`; for a listbox, type its first letters (typeahead) before scrolling. Reader: when `aria-setsize`/`aria-rowcount` exceed what is rendered, say so in `see_screen` ("rows 1-40 of 2,000"). Reads go through `data()`. **Need: yes, driver and reader.**

### 2. Infinite scroll and "load more"

- **UI SDK.** `createVirtualizer` takes `count()` read on every update and an `onEnd`-style callback "to load more" when rendered rows near the end (`virtualizer.ts` options). The agent has no load-more action: what isn't loaded isn't in the data, so it isn't found. `stick-to-bottom.ts` covers logs and chats, with no agent surface.
- **Us today.** Nothing. A "Load more" button is pressable when named; scroll-triggered loading never fires.
- **(a) Published.** `aria-busy` while loading (MUI publishes it; we already wait on `[aria-busy=true]` in `settle`). A feed role (`role=feed` with `aria-setsize`, possibly `-1` for unknown) is the standard pattern; rarely used.
- **(b) Code.** The app's fetch-more action (a `loadMore` handler, or a `fetchNextPage` that the app's own data hook returns) is visible to the live layer as an action, when it is passed as an `on*`/`handle*` prop or returned by an instrumented hook (decision of 08a). Calling it loads data without scrolling.
- **(c) Hint.** None.
- **Recommend.** The same scroll-and-look loop as 1, which triggers scroll loading for free, bounded by reach and by `aria-busy` settling; a "Load more" button counts as a pager step in `pageThrough`. **Need: yes, shares 1's code.**

### 3. Pagination

- **UI SDK.** Pagination has `agent: { actions: ["setPage", "next", "previous", "first", "last"], reveals: true }` (`components/pagination/pagination.ts`). `places()` turns its `pageCount` into one place per other page, and `behind()` looks through them with `setPage`, going back after.
- **Us today.** `pageThrough` in `revealer.ts` presses a button named next or previous inside a pager and turns back after. Mantine's unnamed chevrons break it (task 32). A pager without a count gives no "page 3 of 9".
- **(a) Published.** `aria-current="page"` on the current page button (expected in Mantine and MUI; not checked here, brief 32 relies on it); page numbers as names; `nav` with `aria-label` containing "pagination". Enough to recognise a pager and its ends (brief 32 already says this).
- **(b) Code.** Page and page count often sit in app state (`page`, `pageCount`, `totalPages`), readable by `data()`; the setter is an action.
- **(c) Hint.** None.
- **Recommend.** Published layer, as brief 32 specifies; also jump straight to a numbered page when its button is on screen instead of pressing next n times. **Need: yes, 32 covers most.**

### 4. Data grids: sort, filter, inline edit, column menus, selection, grouping, tree grids, expandable rows

- **UI SDK.** There is no table or data grid component. `foundation/focus/grid-focus.ts` (arrow navigation by index, reaching unrendered rows), `selection/cell-range.ts` (spreadsheet ranges) and `lists/inline-edit.ts` (edit in place) are behaviours with no agent key; no shipped component uses them. A grid is reachable only as a developer's own primitive with an `agent` key. In their benchmark the member table is plain rows, each with its own Menu (the checklist: "give each row its own Menu, with a trigger named for its row").
- **Us today.** Row text names row controls (`nameByRow`); `revealCell` opens an Actual-style cell editor under a column header (`revealer.ts`); column headers name unnamed cells (`naming.ts`: `tableHeader`, `ariaHeader` with `aria-colindex`). Not handled: `role=gridcell` and `row` are not control roles in `CONTROL_ROLES`, so a cell that is focusable but not a button is not a target; `aria-sort` is not read, so the agent can't tell the current sort; selected rows (`aria-selected` on `row`) aren't reported; a treegrid's `aria-expanded` rows aren't closed places; column menus are menus (works when the trigger is named).
- **(a) Published.** React Aria publishes `aria-sort`, `aria-rowindex`, `aria-colcount`, `aria-rowcount` (checked). MUI's Table publishes `aria-sort` (checked). TanStack Table publishes nothing (checked); shadcn's data table wraps it in plain `<table>` and buttons, so sort is a button in the header. AG Grid and MUI X Data Grid: not checked (expected `role=grid`/`treegrid`, `aria-rowcount`, `aria-rowindex`, `aria-sort`, `aria-selected`, `aria-expanded`).
- **(b) Code.** The rows, sort and filter state are app data; `data()` reads and filters them in the script, which is the right way to answer "which invoices over $500" without touching the grid.
- **(c) Hint.** None.
- **Recommend.** Published layer: read `aria-sort` as a column header's state ("sorted ascending"), `aria-selected` on rows, `aria-expanded` on rows and treegrid rows as closed places, and accept `gridcell` as a target for `press` and `fill` (through the cell's editor, as `revealCell` does). Reads go through `data()`. **Need: yes, reader and revealer.**

### 5. Async and dependent comboboxes

- **UI SDK.** `foundation/lists/async-options.ts` debounces typing and keeps only the last answer; a combobox with `filter={false}` takes the loaded `items`. The agent's `setValue` with a label opens the list and waits up to 60 double-frames for items to load (`listItems`); `setQuery` is an action, so a step can type a query. Dependent fields (country then city) need no special support: steps run in order, and each waits for its change to settle.
- **Us today.** `typeAndPick` types, waits for `settle` (`aria-busy`, mutations quiet, up to 800 ms, busy up to 5 s), then picks the matching option; on no options it fails with "showed no options". Dependent fields work when the first change settles before the second step. A slow server (over 800 ms without `aria-busy`) can fail.
- **(a) Published.** `aria-busy` on the listbox, `role=status` "Loading..." text, `aria-activedescendant` (cmdk publishes only that, checked). Our `settle` reads `aria-busy` and an unvalued progressbar.
- **(b) Code.** The query hook's loading state (`isLoading`, `isFetching`) is readable; not used for settling today.
- **(c) Hint.** None.
- **Recommend.** Published layer, plus: when typing shows no options, keep waiting while a status or busy marker is present, and include the options that did show in the failure (brief 32 item 5). **Need: small, mostly in 32.**

### 6. Date, time and range pickers

- **UI SDK.** DatePicker: `agent: { actions: ["setOpen", "setValue", "clear", "setMonth", "previous", "next"], items: () => [] }`, with the comment "Its value is a date, not an item, so a step never opens the calendar to look for one." The value is an ISO date, a `[start, end]` range or null (`createDatePickerController`); DateInput and TimeInput take `setValue`; Calendar adds `setMonth`. So the agent never clicks a calendar grid; it sends `"2026-12-24"`.
- **Us today.** `fill` types into the input. It works when the agent knows the app's format (Actual: MM/DD/YYYY, learned from a failed save until a `data-agent-note` said it; reports 10f-r, 13) and when the value is checked after the app commits it on blur (report 16, "fill checks the value before the app commits it"). A calendar-only picker (no text input, a button that opens a grid) is not handled: `choose` won't find day buttons by a date. Segmented date fields (React Aria's `DateField`: one spinbutton per part) are separate spinbuttons today.
- **(a) Published.** The input's `placeholder` often shows the format ("MM/DD/YYYY"); React Aria's segments are `role=spinbutton` with `aria-valuetext` and labels like "month"; a calendar grid is `role=grid` with day buttons named by full date ("Tuesday, December 24, 2026") in React Aria and react-day-picker v9 (react-day-picker installed in shadcn-admin; its names were not checked). These are enough to fill by typing or to press the day by its full name.
- **(b) Code.** The value's type in app state (a `Date`, an ISO string) and the setter action.
- **(c) Hint.** `data-agent-note` already carries a format when the placeholder doesn't. Nothing new.
- **Recommend.** Published layer: show a date field's placeholder and description as facts in `see_screen` and in a failed step; check `fill` after blur; for a picker that has only a calendar, let `fill(target, "2026-12-24")` open it, move to the month with its next/previous buttons and press the day whose name holds the date; for segmented fields, fill the group by typing the whole date into the first segment (React Aria is expected to advance segments as digits complete them; not checked). **Need: yes, driver.**

### 7. Rich text and code editors

- **UI SDK.** No rich text component. `isWritable` in `agent.ts` counts "an editor's contenteditable root" as writable, and `internal.editor()` lets a component point at its editor element. `foundation/text/text-editor.ts` is the interface TriggerMenu (an @-mention menu) uses to read and write text in "an `<input>`, a `<textarea>`, a TokenInput and any editor a recipe wraps"; TriggerMenu's actions are `setOpen` and `insert`. Formatting (bold, lists) has no agent surface.
- **Us today.** `contenteditable` and `role=textbox` count as fields for naming (`naming.ts`); `fill` clears and types with user-event. Untested on ProseMirror (Tiptap), Lexical, Slate, CodeMirror 6 or Monaco, which intercept `beforeinput` and keep their own model. Toolbar buttons (Bold) are buttons and work.
- **(a) Published.** `role=textbox` with `aria-multiline=true` and a label: present on Tiptap/Lexical by default? Not checked. Monaco and CodeMirror publish a textbox with a label (not checked).
- **(b) Code.** The editor's own commands (`editor.commands.setContent`, `view.dispatch`) are not app actions; the app's `onChange`/`onUpdate` handler is. Calling the app's save with new text is often the reliable path for "set the description to X".
- **(c) Hint.** None.
- **Recommend.** Published layer, measured first: `fill` on each editor; if typing fails, try `user.paste` (already proposed in `research/libraries-and-apis.md`, "`user.paste` for long values"), which editors handle through their paste path. Formatting stays the toolbar's buttons. **Need: measure; likely a paste fallback.**

### 8. Drag and drop and reorder

- **UI SDK.** `foundation/drag-and-drop/reorder.ts`, `transfer.ts` (kanban columns), `tree-reorder.ts` and `direct-manipulation/move.ts` give keyboard and pointer moves through a draft that commits on drop. They live under a primitive's api (`api.reorder.move(key, index)`), not as top-level actions, and `move` is not in `verbs`, so the agent sees none of it unless the developer adds a method and lists it. The docs' example is exactly that: a `board` primitive with `moveCard(card, column)` in `agent.actions`. No shipped component reorders.
- **Us today.** Nothing; task 31 (on hold) has the agreed design: `drag(source, target)`, keyboard when the item advertises it, pointer, HTML5 events, the app's own move action last, verified by reading back.
- **(a) Published.** `@hello-pangea/dnd` publishes `aria-roledescription` and the instruction "Press space bar to start a drag." through `aria-describedby` (checked); React Aria's drag and drop publishes `aria-roledescription` (checked in `react-aria`). dnd-kit publishes `aria-roledescription="sortable"` and screen reader instructions by default (not checked here; brief 31 says to check). These say "this item is draggable by keyboard", which is the fact the driver needs.
- **(b) Code.** The app's own move (`moveTask(id, status)`, `reorder(list, from, to)`, `onDragEnd` with a result object) is an action the live layer sees. `onDragEnd(result)` takes a library-shaped object; calling it with a hand-built `{ source, destination, draggableId }` works for pangea but is library knowledge.
- **(c) Hint.** None: the keyboard instructions are already in the page.
- **Recommend.** As brief 31: published layer first (keyboard from the published instructions, then pointer), code layer last. Nothing UI SDK does is better, since it needs the developer's `moveCard`. **Need: yes, task 31.**

### 9. Sliders and range sliders

- **UI SDK.** Slider: `agent: { actions: ["setValue"] }`; the value is a number or one number per thumb, like `[20, 80]`. `valueFor` checks the kind and range; a number the slider moves to its nearest step fails with what it holds ("took 7.5, not 7.4 ... it moves in steps of 0.5").
- **Us today.** `fill` sets a native `input type=range` through the value setter and fires `input` and `change`. An ARIA slider (`role=slider` on a div: Radix, MUI, React Aria, Mantine) goes down `fill`'s typing branch, where user-event's `clear` refuses a non-editable element (the same error task 30 hit on Mantine's read-only select), so it fails. Two-thumb sliders are two sliders with separate names.
- **(a) Published.** `role=slider` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-valuetext`, `aria-orientation`, and the standard keys (arrows by step, Page Up/Down, Home, End). This is the WAI-ARIA slider pattern; Radix, MUI, React Aria and Mantine are expected to follow it (not checked here; brief 31 tests each). That is enough: press Home, then the arrow key `(target - min) / step` times, or compute from the current value; read `aria-valuenow` back.
- **(b) Code.** The setter action, as last resort.
- **(c) Hint.** None.
- **Recommend.** Published layer through keys, as brief 31 item 7; report where it landed when off-step, the way UI SDK does. **Need: yes, task 31.**

### 10. File upload

- **UI SDK.** FileInput: `actions: ["setValue", "addFiles", "removeFile", "clear", "open"]`, items are the files it holds. A step can't carry a `File`, so `setValue`/`addFiles` with text fails with "Leave choosing a file to the person"; `removeFile` and `clear` work by name.
- **Us today.** Not handled; the reader knows `file` only as a kind word.
- **(a) Published.** `input type=file` (often visually hidden behind a dropzone button), `accept`, `multiple`.
- **(b) Code.** The app's upload handler takes a `File`; the closed box can't make one from the user's disk.
- **(c) Hint.** None.
- **Recommend.** Same rule as UI SDK: choosing a file is the person's act. `press` on the dropzone opens the picker for the person; removing and listing attached files works through the page. If the agent itself produced the content (a CSV it wrote), a later decision could let the bridge build a `File` from text and set it with user-event's `upload`; not now. **Need: small: report "needs a person" with a clear message instead of failing oddly.**

### 11. Color pickers

- **UI SDK.** ColorPicker: `actions: ["setValue"]`, the value a CSS color string; `foundation/color/` parses any CSS color, `direct-manipulation/area.ts` is the 2D thumb ("the thumb is a slider for the x axis whose text names both").
- **Us today.** A picker with a hex text input works with `fill`; a canvas-like saturation area doesn't.
- **(a) Published.** Most pickers have a hex/RGB text field (React Aria `ColorField`, react-colorful's optional input, Mantine `ColorInput`). The area thumbs are sliders.
- **(b) Code.** The setter.
- **(c) Hint.** None.
- **Recommend.** Published layer: `fill` the hex field when there is one; sliders through 9. **Need: no new work beyond 9.**

### 12. Nested and hover menus, hover-only controls, context menus, long press

- **UI SDK.** Menu: `actions: ["setOpen"]`; `press` with an item's text opens a closed menu and clicks the item (`pressing`). A submenu is its own Menu whose trigger is an item of its parent (`components/menu/menu-parts.ts`: "A submenu's trigger is an item of its parent menu"), so an item two levels down is one press per level. Data menus describe submenus as `{ type: "submenu", label, items }`. Tooltip and HoverCard have `setOpen`, so hover is never simulated; `staysClosed` keeps a disabled tooltip closed. A context menu is a Menu with a `context-trigger` slot; long press is `direct-manipulation/hold.ts`, bound in `menu-parts.ts`; the agent opens either with `setOpen`, no gesture.
- **Us today.** Row menus work ("Jane Doe > Archive", `menuTriggers`, `menuItemFor`). A submenu trigger is a `menuitem` with `aria-haspopup`; clicking it opens the submenu in Radix and React Aria (not measured). Controls hidden until hover with `display:none` or `visibility:hidden` are not shown (`isShown` uses `checkVisibility`); ones with `opacity: 0` are found and clicked fine, since user-event's click sends pointer events but CSS `:hover` never matches. Right-click context menus aren't reachable: nothing sends `contextmenu`.
- **(a) Published.** Hover-only buttons are often still in the DOM with `opacity: 0` and reachable (expected for shadcn-style row actions; not checked); the ones that are `display:none` until `:hover` can't be shown by synthetic events. A context-menu region has no standard ARIA marker; Radix's ContextMenu trigger: not checked.
- **(b) Code.** The handlers behind the menu items are actions.
- **(c) Hint.** None.
- **Recommend.** Driver: hover (user-event `hover`) the row before reading or pressing inside it, which shows JS-driven hover controls; for `press("Row > Item")` where no menu trigger exists on the row, try a right click (`pointer({ keys: "[MouseRight]" })`) on the row and look for a menu; long press only when the lab finds an app that needs it. CSS-only `:hover` stays out of reach, and the readiness report can name such controls. **Need: yes, small.**

### 13. Command palettes and keyboard shortcuts

- **UI SDK.** Command: `actions: ["run", "setValue", "setQuery", "setPages"]` (`components/command/command.ts`), so the agent runs an item by name without the palette's shortcut. `foundation/shortcuts/shortcuts.ts` registers app-wide shortcuts scoped to open layers; the agent has no key action at all, so a shortcut-only feature is unreachable.
- **Us today.** A palette that is open is a combobox plus listbox (cmdk: `aria-activedescendant`, checked) and works with `fill`/`choose`. Opening it needs its shortcut, and `run` has no `key()` (the driver has `key`, `script.ts` doesn't expose it).
- **(a) Published.** `aria-keyshortcuts` on the trigger or the command, when the app sets it (rare); visible `<kbd>` hints next to menu items (common).
- **(b) Code.** Every command in a palette is an app action or a route; the live layer and the app map already reach them without the palette.
- **(c) Hint.** None: `aria-keyshortcuts` is the standard way to say it.
- **Recommend.** Expose `key(keys)` in `run` as a plain fact ("presses keys, like key('{Meta>}k{/Meta}')"); show `aria-keyshortcuts` with controls. A palette is a convenience: the agent reaches what it runs through `go` and `press`. **Need: small, worth measuring whether `key` helps or distracts.**

### 14. Multi-step wizards with validation

- **UI SDK.** A stepper whose steps are items with `reveals: true` is searched like tabs: "a step on 'Card number' selects the Billing step and fills the field there" (`your-components.mdx`, Content Behind Items). A linear stepper that won't skip ahead needs its Continue button to be one of theirs (checklist item 2). Validation errors show through Field's `shown: (state) => !!state.errors.length` and its `errors` state.
- **Us today.** `press("Next")` works; a field on a later step isn't findable until the step is reached, and `find(..., { closed: true })` doesn't open steps (they aren't tabs or sections). A failed step's answer lists what's on screen, which includes validation text near the step (and `aria-invalid`/`aria-describedby` errors when the app sets them).
- **(a) Published.** Steppers rarely publish tabs semantics; MUI Stepper renders plain step labels; some use `aria-current="step"`. Errors use `aria-invalid` and `aria-describedby` or `aria-errormessage`.
- **(b) Code.** The app map (`see_app`) often holds the wizard's step components and their fields; the step index is app state.
- **(c) Hint.** None.
- **Recommend.** Published layer: report `aria-invalid` fields with their error text after a failed press (facts); show `aria-current="step"` as the place. Don't try to look ahead behind a linear wizard: pressing Next has side effects. The model writes the steps in order from the task, which already works. **Need: small (error facts).**

### 15. Stacked modals, drawers, popovers, toasts with actions

- **UI SDK.** Dialog, Drawer (`setOpen`, `setSnapPoint`), Popover (`setOpen`). "What an open modal covers is out of a person's reach", so a step on it fails naming the modal; but the snapshot still lists the page behind an open modal (checklist). Toasts: `agent: { actions: ["pause"], shown: (state) => hasToasts(state.items) }`; `toastButtons` keeps a toast's action and close pressable whenever the toast is on the page, and `pause` stops it timing out.
- **Us today.** `openModal` scopes reading to the last open modal (`aria-modal`, `alertdialog`, `:modal`, or the rest of the page `aria-hidden`/`inert`), so stacked modals resolve to the top one. Popovers and drawers are read as regions. A toast's Undo button is pressable while shown; task 19 made actions pending behind an Undo notice survive. A toast that times out before the step reaches it is lost.
- **(a) Published.** `role=status`/`alert` with `aria-live` for toasts (sonner, Radix Toast); `aria-modal`, `role=dialog` for modals.
- **(b) Code.** The toast's action is usually an app callback passed to `toast(...)`, not visible to the live layer as a prop of a rendered component.
- **(c) Hint.** None.
- **Recommend.** Published layer as today; add: when a step's target is in a toast, hover it first (sonner and Radix Toast are expected to pause on hover; not checked from source), which is UI SDK's `pause` done the person's way. **Need: small.**

### 16. Tree views

- **UI SDK.** Tree: `actions: ["setExpanded", "expand", "collapse", "expandAll", "collapseAll", "setValue", "setChecked"]`, `closed: true`, `items: (api) => api.internal.items()`; `fromData` walks `children`, so closed branches' nodes are known and `setValue` selects one without expanding. `query({ within })` includes closed branches.
- **Us today.** `treeitem` is a control role; a collapsed branch's children aren't in the DOM, and `closedPlaces` only treats buttons with `aria-expanded=false` as sections, not `treeitem`s, so a node under a closed branch isn't found.
- **(a) Published.** `role=tree`, `treeitem` with `aria-expanded`, `aria-level`, `aria-setsize`, `aria-posinset`, `aria-selected` (WAI-ARIA tree; React Aria publishes these, checked for setsize/posinset).
- **(b) Code.** The tree data (nested `children`) is usually app data, readable by `data()`.
- **(c) Hint.** None.
- **Recommend.** Revealer: a `treeitem` with `aria-expanded="false"` is a closed place, searched like a section, deepest path last ("Projects > Atlas > Docs"); show `aria-level` as place. **Need: yes, small.**

### 17. Canvas UIs: charts, maps, node editors, pan and zoom

- **UI SDK.** `foundation/canvas/viewport.ts` (pan and zoom one world layer), `canvas/connect.ts` (wire ports), `direct-manipulation/move.ts`, `resize.ts`, `spans.ts` (Gantt bars), `selection/lasso.ts`. None has an agent surface; none is used by a shipped component. A node editor is reachable only through a developer's primitive with actions. Image Cropper is the one shipped canvas-like component: `actions: ["setCrop", "rotate", "flip", "setZoom"]`.
- **Us today.** A `<canvas>` or an SVG chart has nothing for the reader. Buttons around it (zoom in, add node) work. Reading a chart's numbers works through `data()` when the chart's data is a prop (Recharts, Chart.js wrappers).
- **(a) Published.** Little: React Flow nodes are focusable `group`/`button` elements with `aria-label`s and keyboard moves (not checked); maps publish almost nothing; charts sometimes a hidden table.
- **(b) Code.** The app's actions (`addNode`, `connect(source, target)`, `setViewport`) and data (`nodes`, `edges`, the chart's series). This is the only general path, and it is the same one UI SDK asks the developer to write, except ours is found from code.
- **(c) Hint.** `data-agent-note` on the canvas ("Nodes and edges are in `flow`; use `addEdge` to connect") if the lab shows the agent can't tell which data and actions belong to the canvas. Nothing new.
- **Recommend.** Code layer: data to read, actions to change; published layer for the controls around it. No gestures on canvases. **Need: measure only.**

### 18. Real-time lists that change while acting

- **UI SDK.** Refs are keyed by `component|label|row`, so a row that re-renders keeps its ref; `act` returns `gone` for refs that left and `appeared` for new ones; a set that a later render undoes fails as "didn't take". Matching by row text makes reorders harmless; an exact-label tie with row text that others can write is refused.
- **Us today.** Targets are words re-resolved at each step, so a moved row is found again; task 14 reports new rows. A row that moves between read and click (a live feed) could be clicked at the wrong place: `click` takes the element, not coordinates, so only a replaced element is a risk.
- **(a) Published.** `aria-live` regions; `aria-busy` during updates.
- **(b) Code.** Changes arrive as data; `data()` reads a snapshot.
- **(c) Hint.** None.
- **Recommend.** Published layer as today; the lab should run one feed that inserts rows every second and check that `press("Row > Action")` hits the right row and that the answer's "didn't take" catches a revert. **Need: measure only.**

### 19. Shadow DOM and web components

- **UI SDK.** The web components adapter registers custom elements as primitives, and `composedOrder` in `agent.ts` orders nodes across shadow roots ("a host comes before what its shadow root holds"). Their components only.
- **Us today.** `readControls` uses `querySelectorAll("*")`, which doesn't enter shadow roots, so controls inside open shadow roots are invisible; closed shadow roots are out of reach for anyone. `dom-accessibility-api` names elements across shadow boundaries only partly (not checked).
- **(a) Published.** An open shadow root's controls have roles and names like any others; the reader just has to walk into `el.shadowRoot`. Form-associated custom elements publish their role through `ElementInternals` (`internals.role`), which `getRole` may not read (not checked).
- **(b) Code.** Not relevant (web components aren't React source).
- **(c) Hint.** None.
- **Recommend.** Reader: walk open shadow roots (a composed tree walk), and use `computedRole`/`ariaRole` from the element or its internals where available. Rare in React apps (design-system web components such as Shoelace or Ionic). **Need: yes, small, low priority.**

### 20. iframes

- **UI SDK.** Nothing: `foundation/popups/frame-guards.ts` only keeps Tab focus inside a popup that holds an iframe. The bridge reads only its own document.
- **Us today.** Same: the bridge reads `document`. A same-origin iframe could be read; a cross-origin one (Stripe card fields, embedded videos, OAuth) cannot, by the browser's rules.
- **(a) Published.** The iframe's `title` names it.
- **(b) Code.** None.
- **(c) Hint.** None.
- **Recommend.** List an iframe as a region named by its `title` with "content not reachable" when cross-origin, so the agent says so instead of searching. Same-origin iframes: read only when the lab finds a real app that needs it. Card fields in cross-origin iframes are a person's job anyway (secret). **Need: small (a fact in `see_screen`).**

## Hints in general

### What standard ARIA already carries

| Need | Standard attribute | Who publishes it (checked) |
| --- | --- | --- |
| The list is longer than what is rendered | `aria-setsize`, `aria-posinset`, `aria-rowcount`, `aria-rowindex`, `aria-colcount` | React Aria (all of them), React Aria Components |
| Loading, wait | `aria-busy`, `role=status`, unvalued `role=progressbar` | MUI (`aria-busy`); we already wait on it |
| Current sort | `aria-sort` on a column header | React Aria, MUI Table |
| Opens a popup, and which kind | `aria-haspopup`, `aria-expanded`, `aria-controls` | Radix, React Aria, MUI; we read them |
| Selected, current | `aria-selected`, `aria-current` (`page`, `step`) | common |
| Can be dragged by keyboard, and how | `aria-roledescription` plus instructions via `aria-describedby` | `@hello-pangea/dnd`, React Aria |
| Number range and step | `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-valuetext` | every slider library |
| Keyboard shortcut | `aria-keyshortcuts` | rare |
| Error on a field | `aria-invalid`, `aria-errormessage`, `aria-describedby` | common in form libraries |
| What a control does, beyond its name | `aria-description`, `aria-describedby` | we show them (decision of task 13) |
| Highlighted option in a list that keeps focus in the input | `aria-activedescendant` | cmdk, React Aria |

Every fact the patterns above need is in this table, or in the code layer's data and actions. The gaps are in what we read and how we act, not in what the page says.

### Is a family of `data-agent-*` hints justified?

No. Beyond `data-agent-note` (free text for what no attribute says: a date format, a flow, which data a canvas shows) and the three marks (`confirm`, `secret`, `hidden`), every candidate either repeats standard ARIA or asks the developer for what the code layer already reads. Candidates considered and rejected:

| Candidate | What it would say | Why not |
| --- | --- | --- |
| `data-agent-name="Due date"` | A name for an unnamed control | `aria-label` says it, and helps screen reader users too; the readiness report already tells the developer. |
| `data-agent-count="2000"` | A virtualized list's full size | `aria-rowcount` / `aria-setsize`; and `data()` has the array. |
| `data-agent-format="MM/DD/YYYY"` | A field's format | `placeholder` usually shows it; `data-agent-note` covers the rest (measured in task 13). |
| `data-agent-action="moveCard"` | Which app action a widget calls | The live layer finds actions from code; tying DOM to function names is a catalog in disguise, which the project rejects. |
| `data-agent-drop="Done"` / `data-agent-drag` | Drop targets and draggable items | Drag libraries publish `aria-roledescription` and instructions; targets have names (column headings). |
| `data-agent-load-more` | What loads more rows | Scrolling or a named button does it; the fetch-more action is visible in code. |
| `data-agent-shortcut` | A keyboard shortcut | `aria-keyshortcuts` is the standard. |

So the minimal set stays as it is: `data-agent-note`, `data-agent-confirm`, `data-agent-secret`, `data-agent-hidden`. All optional; the plugin works without any. If the lab finds a pattern that only a hint can fix, it should first try a `data-agent-note` sentence on it and measure, as task 13 did.

## Ranking for the lab

By how common the pattern is in React apps (admin and SaaS apps on Radix/shadcn, MUI, Mantine, React Aria, Ant Design) and how broken it is for us today (from the code above and reports 10b1, 10f-r, 16, 30 and briefs 31, 32). "Broken" is a reading of the code, to be measured by the lab.

| Rank | Pattern | Common | Today | Already planned |
| --- | --- | --- | --- | --- |
| 1 | Selects and comboboxes: closed options, read-only selects, async, virtualized options (5, part of 1) | very | partly broken (task 30 found two bugs) | task 32 |
| 2 | Data tables: pagination, sort state, row selection, row actions, inline edit (3, 4) | very | partly: rows and cells work, unnamed pagers, `aria-sort`, selected rows and gridcells don't | 32 (pager) |
| 3 | Date and time pickers, including calendar-only and segmented (6) | very | partly: typed fields work when the format is known; calendar-only and segments untested | none |
| 4 | Virtualized lists and infinite scroll (1, 2) | common in data-heavy apps | broken for rows and options not rendered; reads work through `data()` | none |
| 5 | Hover-only controls, nested and context menus (12) | common | partly: opacity-hidden works, display-hidden and right-click don't | none |
| 6 | Sliders and range sliders (9) | common | broken for ARIA sliders | task 31 |
| 7 | Drag and drop and reorder (8) | common in boards and settings | broken | task 31 |
| 8 | Rich text and code editors (7) | common | untested | none |
| 9 | Modals, drawers, popovers, toasts with actions (15) | very | works; a timing-out toast can be lost | none |
| 10 | Multi-step wizards with validation (14) | common | works in order; errors not reported as facts | none |
| 11 | Tree views (16) | medium | broken under closed branches | none |
| 12 | File upload (10) | common | not handled (should say "needs a person") | none |
| 13 | Command palettes and shortcuts (13) | medium | open palette works; no `key()` | none |
| 14 | Real-time lists (18) | medium | likely works; unmeasured | none |
| 15 | Canvas UIs (17) | medium-low | controls around it work; canvas needs the code layer | none |
| 16 | Color pickers (11) | low | hex field works; area via sliders | 31 (sliders) |
| 17 | iframes (20) | low-medium | not reachable; no fact says so | none |
| 18 | Shadow DOM and web components (19) | low in React | broken | none |

Suggested lab order: 1 to 4 first (most common, and 1 and 2 overlap task 32), then 5, 8, 10, 11, 12 (small driver and reader changes), with 6 and 7 left to task 31 and 13 to 18 measured once each to confirm the reading above.

## What to take from UI SDK, and what not

Take:

- The value-as-data idea where the page already publishes it: a date is `"2026-12-24"`, a slider is a number, a range is two numbers, and the bridge turns that into the gestures. The agent should never be asked to click a calendar cell or count arrow presses.
- "Took 7.5, not 7.4: it moves in steps of 0.5" style failures for anything that snaps.
- Treating file choice as the person's act.
- `query({ within, from })`-style paging for long option lists, which brief 32's capped option lists already follow.

Don't take:

- The `agent` key, `definePrimitive` or any registration: the live layer finds actions and data from code.
- Method calls instead of gestures for standard controls: they skip the app's own handlers, and we can't call another library's methods without reading its internals.
