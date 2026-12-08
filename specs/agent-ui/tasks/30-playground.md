# 30: A playground app: chat with an agent that uses the app

Model: opus. Depends on: 26. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user wants an app to play with: a chat (assistant-ui) beside a simple multi-page app, where they type a request and watch the agent navigate, fill forms and do different interactions through our tools. Each page shows one feature. Keep it simple and pleasant; it is for a person to try things, not a benchmark.

## Read

- Root `README.md` (the tools, marks, notes, plugin options), `packages/connect/README.md` (the assistant-ui section), `reports/11.md` (how `apps/connect-examples` wires assistant-ui with a server-side model).
- `packages/connect/src/assistant-ui.tsx` (`agentUIToolkit`), `apps/connect-examples/server/` (the dev-server route pattern) — read only; task 29 is editing them.

## The model and the key

- A dev-server route in the playground's own Vite config calls OpenRouter with AI SDK (`@openrouter/ai-sdk-provider` or the OpenAI-compatible provider), model from `OPENROUTER_MODEL` (`anthropic/claude-sonnet-5.5`), key from the repository root's `.env` (`OPENROUTER_API_KEY`), read on the server only. The key never reaches the browser, logs, files or screenshots.
- Tools come from the page through `@agent-ui/connect/assistant-ui` and run in the browser, as in the connect examples.

## Owned paths

- `apps/playground/**` (new package `playground`, private), `pnpm-lock.yaml` and `node_modules` under the `pnpm` lock.
- Not `packages/**`, `apps/connect-examples/**`, `apps/demo/**` (tasks 28 and 29 work there). If the playground needs a change in a package, write it under `## Found outside scope` and work around it inside the playground.

## Do

1. A small app: Vite, React, React Router, one mainstream component library used as its docs show (Mantine or shadcn/ui; pick the simpler), a sidebar of pages, and the assistant-ui chat always visible on the right, showing each tool call and its result in a collapsible block. `agentUI()` in its Vite config, nothing else agent-specific except the marks and notes listed below. Dev server on port 5800 (`pnpm --filter playground dev`).
2. Pages, each with a heading, a short line saying what it shows, and three clickable suggested prompts that fill the chat input:
   - **Simple form:** profile (name, email, country select, a newsletter switch, save).
   - **Complex form with notes:** shipping and billing with conditional fields (billing only when "different address" is checked), a date field in DD/MM/YYYY, a combobox with suggestions, a multi-select, a required field with validation; `data-agent-note` on the form and on two fields saying the format and the condition.
   - **Hidden things:** tabs and collapsed sections; the asked-for setting lives behind a closed tab inside a closed section.
   - **Table:** about 60 orders, pagination, a menu on each row (refund, cancel, duplicate), bulk select, and "Delete order" marked `data-agent-confirm="This permanently deletes the order"` so the chat asks Allow / Deny.
   - **Secret fields:** a password and a card number; the agent can fill but never read them.
   - **Undoable action:** archiving shows a "Archived · Undo" notice and commits when it closes.
   - **Navigation:** the sidebar itself, and prompts that span pages ("go to Orders and refund the last order from Berlin, then set my newsletter off").
3. State in memory with a "reset demo data" button, so the user can play repeatedly.
4. A short `apps/playground/README.md`: how to run it (`.env` key, `pnpm --filter playground dev`, open `http://localhost:5800`), what each page shows, what a message costs roughly, and that the key stays on the server.
5. Check it works: a Playwright test with AI SDK's mock model that sends one prompt per page and asserts the app's state (no cost); then one real message per page through OpenRouter, under the `bench` lock, spending limit $1; record what the agent did in the report.

## Verify

```bash
cd <repo>
pnpm --filter playground typecheck && pnpm --filter playground build
pnpm --filter playground e2e
grep -rn "sk-or-" apps/playground --exclude-dir=node_modules || echo "no key in the playground"
```

## Done when

- Every page works with a real message; the mock test passes; the README tells the user how to start it.
- Report written per `_launch-notes.md`, last line `TASK 30 COMPLETE` or `TASK 30 BLOCKED: <reason>`.
