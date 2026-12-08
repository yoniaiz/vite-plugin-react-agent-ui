# 05d: Demo app

Model: opus. Depends on: 01. Read with: `README.md`, `_launch-notes.md`.

## Goal

`apps/demo`: an ordinary multi-screen React app, written the way a mainstream component library's docs show, with a real router and no agent-specific code. Issues 05-09 develop and prove features on it, so it must contain what their acceptance criteria need (listed below). It must look like an app a team would really ship, not a test page.

## Read

- `issues/05-app-map-and-navigation.md`, `06-...vocabulary.md`, `07-render-into-the-side-panel.md`, `08-wire-rendered-ui-to-the-app-and-the-agent.md`, `09-surfaces-keep-and-an-in-place-example.md`: only their "Acceptance criteria" sections, to know what the app must contain.

## Owned paths

- `apps/demo/**` (new package `demo`, private)

## Do

1. Stack: Vite + React 19 (catalog versions) + TypeScript, React Router v7 in data-router mode (`createBrowserRouter`), and Mantine (current major) as the component library, used as its docs show. Own CSS with a few custom properties (brand colour, radius, spacing) the app really uses next to Mantine's theme. Dev server on port 5500 (`pnpm --filter demo dev`), `build` and `preview` scripts.
2. Screens (at least six, some nested, one with a param, one lazily loaded with `lazy`):
   - Dashboard: summary cards (built from Mantine `Card` with header and title the way the app does it everywhere), a small chart or stat list.
   - Invoices: a table of about 40 invoices with status (paid, open, overdue), customer, amount, due date; selecting a row opens Invoice detail (`/invoices/:id`) with an edit form (amount, due date, status, note) that saves through the app's update action; a delete with a confirm dialog.
   - Transactions: 1,000 seeded rows (deterministic generator), paginated table, with an amount column.
   - Customers: list and a create form with validation.
   - Settings: nested routes `/settings/profile` (name, email, a password field, a card number field), `/settings/notifications` (sections Email and Slack, switches including "Weekly digest" and "Deploy failures" in both sections), `/settings/team` (members with a row menu).
   - Support chat: a chat screen built with a common chat UI library used as its docs show (for example `@chatscope/chat-ui-kit-react`); messages from a local fake responder, no network. Issue 09 will put a marked div inside a message later.
3. Data: an in-memory store with the app's own data hooks and actions, the way a real app would write them (for example a React context or `zustand` store with `useInvoices()`, `useInvoice(id)`, `updateInvoice()`, `selectInvoice()`, `deleteInvoice()`, `createCustomer()`), seeded deterministically, with a simulated delay on writes. Overdue status must be derived from the due date against a fixed "today" so it is deterministic, and a test-visible way to change data must exist through the app's own UI (for example marking an invoice paid changes the overdue list).
4. Navigation: an app shell with a sidebar of `NavLink`s to every top-level screen.
5. Write `apps/demo/README.md`: what the app has, which screens, which data hooks and actions, and the line "this app must never import from this project or contain agent-specific code".
6. A small Playwright smoke test (`apps/demo/e2e/`, its own config starting the dev server) that visits every screen and checks its heading, and edits one invoice and sees the change. Script `pnpm --filter demo e2e`.

## Out of scope

- Any import from `@agent-ui/*`, any agent code, any `data-agent-*` attribute, a design document (06a adds a fixture for that). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm --filter demo typecheck && pnpm --filter demo build && pnpm --filter demo e2e
grep -rn "agent-ui\|data-agent" apps/demo/src || echo "no agent code"
```

## Done when

- All commands pass; the app builds; the smoke test passes; the grep prints "no agent code".
- A screenshot of the Invoices screen and the Settings notifications screen saved in `apps/demo/screenshots/`.
- Report written per `_launch-notes.md`, last line `TASK 05d COMPLETE` or `TASK 05d BLOCKED: <reason>`.
