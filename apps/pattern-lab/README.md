# Pattern lab

One screen per advanced UI pattern, each built with a mainstream library the way its docs show it, and no agent-specific code. The only agent line is `agentUI()` in `vite.config.ts`. Used by task 34 to measure the bridge on each pattern (`benchmarks/patterns`).

```bash
pnpm --filter pattern-lab dev     # http://localhost:6830
```

Each screen has a task box at the top (hidden from agents with `data-agent-hidden`) that lists its cases and ticks each one when the app's state says it's done. The benchmark reads the same checks through `window.__lab.check(screenId)`. A reload resets everything.

| Pattern | Screens | Libraries |
| --- | --- | --- |
| 1. Selects and comboboxes | `selects-mantine`, `selects-react-select`, `selects-mui` | Mantine 9, react-select 5, MUI 9 (with a react-window virtualized Autocomplete) |
| 2. Data tables | `tables-mui-x`, `tables-tanstack` | MUI X DataGrid 9 community, TanStack Table 8 with shadcn/ui markup on Radix |
| 3. Date and time pickers | `dates-mui`, `dates-react-aria`, `dates-mantine` | MUI X Date Pickers 9, React Aria Components, Mantine Dates 9 |
| 4. Virtualized lists, infinite scroll | `lists-tanstack-virtual`, `lists-react-window`, `lists-feed` | TanStack Virtual 3, react-window 2, an IntersectionObserver feed and a Load more button |
| 5. Hover-only controls, nested and context menus | `menus-radix`, `menus-mui` | Radix DropdownMenu and ContextMenu, CSS hover, MUI Menu at the pointer |
| 6. Sliders | `sliders` | Radix, MUI, Mantine, native range |
| 7. Drag and drop | `drag-and-drop` | dnd-kit core 6 and sortable 10 |
| 8. Rich text and code editors | `editors` | Tiptap 3, Lexical, CodeMirror 6 (`@uiw/react-codemirror`) |
| 9. Modals, drawers, popovers, toasts | `overlays` | Radix Dialog and Popover, MUI Drawer, sonner |
| 10. Wizard with validation | `wizard` | react-hook-form 7 |
| 11. Tree view | `tree` | MUI X Tree View 9 |
| 12. File upload | `upload` | react-dropzone 20 |
| 13. Command palette | `command-palette` | cmdk 1 |
| 14. Real-time list | `live-list` | React state, a row a second, a change the server undoes |
| 15. Canvas chart | `canvas-chart` | Chart.js 4 via react-chartjs-2 |
| 16. Color picker | `color-picker` | react-colorful 5 |
| 17. iframes | `frames` | same-origin, and sandboxed (opaque origin) |
| 18. Web components | `web-component` | custom elements with open shadow roots |

Screens report their state through `lab.report(...)` in `src/lab.ts`, called as a property so the live layer does not offer it to agents as an app action.
