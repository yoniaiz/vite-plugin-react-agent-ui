# demo

Tallyhouse, a small invoicing app used to develop and prove the plugin's features. It is written the way Mantine, React Router and chatscope document their libraries, with no knowledge of this project.

**This app must never import from this project or contain agent-specific code.**

## Stack

- Vite, React 19, TypeScript
- React Router 7 in data-router mode (`createBrowserRouter`, `src/router.tsx`)
- Mantine 9 (`@mantine/core`, `dates`, `form`, `hooks`, `notifications`), Tabler icons
- `@chatscope/chat-ui-kit-react` for the support chat
- `zustand` for the in-memory store
- Own CSS custom properties in `src/styles/app.css` (`--app-brand`, `--app-radius`, `--app-space` and a few more) next to the Mantine theme in `src/theme.ts`

## Scripts

```bash
pnpm --filter demo dev        # http://localhost:5500
pnpm --filter demo build
pnpm --filter demo preview    # serves dist on 5500
pnpm --filter demo typecheck
pnpm --filter demo e2e        # Playwright smoke test, starts the dev server
```

## Screens

| Path | Screen | Notes |
| --- | --- | --- |
| `/` | Dashboard | Summary cards (Outstanding, Overdue, Collected, Customers), revenue by month, overdue invoices |
| `/invoices` | Invoices | 40 invoices; filter All / Open / Overdue / Paid (`?status=`), search |
| `/invoices/:id` | Invoice detail | Edit form (amount, due date, status, note), Mark as paid, Delete with a confirm dialog |
| `/transactions` | Transactions | 1,000 seeded rows, 25 per page, type filter, amount column. Loaded with the route's `lazy` |
| `/customers` | Customers | List with open balance |
| `/customers/new` | New customer | Create form with validation |
| `/settings/profile` | Settings → Profile | Name, email, password, card number |
| `/settings/notifications` | Settings → Notifications | Sections Email and Slack, each with Weekly digest, Deploy failures, Invoice paid, New customer |
| `/settings/team` | Settings → Team | Members with a row menu: Make admin / Make member, Remove from team (confirm dialog) |
| `/support` | Support | Chat with a local fake responder, no network |

The sidebar (`src/components/AppLayout.tsx`) links to every top-level screen. Every summary panel is a `SectionCard` (`src/components/SectionCard.tsx`): a Mantine `Card` with a header section holding the title.

## Data

All data is in memory (`src/data/store.ts`), seeded deterministically from a fixed seed (`src/data/seed.ts`) and reset on reload. "Today" is fixed at 2026-11-20 (`src/data/today.ts`). An invoice is stored as `open` or `paid`; `overdue` is derived from the due date against that fixed today. Writes wait 400 ms to feel like a network call.

Hooks (`src/data/hooks.ts`):

- `useInvoices(status?)`, `useInvoice(id)`, `useOverdueInvoices()`, `useSelectedInvoiceId()`, `useOpenInvoice()`
- `useCustomers()`, `useCustomer(id)`
- `useTransactions()`, `useTeam()`, `useProfile()`, `useNotificationSettings()`, `useChat()`

Actions (`src/data/store.ts`):

- `selectInvoice(id)`, `updateInvoice(id, update)`, `markInvoicePaid(id)`, `deleteInvoice(id)`
- `createCustomer(input)`
- `updateProfile(profile)`, `setNotification(channel, topic, enabled)`
- `changeMemberRole(id, role)`, `removeMember(id)`
- `sendChatMessage(text)`

Marking an overdue invoice paid, or moving its due date past today, takes it off the overdue list on the Dashboard and the Invoices screen.
