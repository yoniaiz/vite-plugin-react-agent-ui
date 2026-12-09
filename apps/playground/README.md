# Playground

A small app with a chat beside it. Type a request, or click one of the suggested prompts on a page, and watch the agent do it in the app through `window.agentUI`: navigate, fill forms, open closed tabs, act on table rows, and ask you before a step that needs a person. Each tool call shows in the chat as a block you can open to see the script the agent sent and what came back.

Built with Vite, React, React Router, Mantine and assistant-ui. The only agent-specific code in the app is `agentUI()` in `vite.config.ts`, a few `data-agent-*` marks and notes on the pages, and the chat.

## Run it

1. Put an OpenRouter key in the repository root's `.env` (see `.env.example`):

   ```
   OPENROUTER_API_KEY=...
   OPENROUTER_MODEL=anthropic/claude-sonnet-5.5
   ```

2. Start it:

   ```bash
   pnpm --filter playground dev
   ```

3. Open http://localhost:5800.

If the chat shows "Cannot connect to API: self-signed certificate in certificate chain", a proxy on your network inspects TLS and Node doesn't trust its certificate. Start with `NODE_USE_SYSTEM_CA=1 pnpm --filter playground dev` so Node uses the system's certificates.

The key is read by the dev server only (`server/chat.ts`, the `/api/chat` route). It never reaches the browser, and it isn't logged. The tools run in your page: the server sends the model's tool calls to the browser and the results come back with the next request.

**Reset demo data** in the sidebar puts every page back as it started. Everything is kept in memory, so a reload resets too. **New chat** clears the conversation.

## Pages

| Page | What it shows | Try |
| --- | --- | --- |
| Start | Navigation. One message can span pages; the agent moves through the app's own router. | "Go to Orders and refund the last order from Berlin, then set my newsletter off" |
| Profile | A simple form: text fields, a country select, a newsletter switch, Save. | "Change my name to Ada Lovelace and my country to Germany, then save" |
| Checkout | A complex form: billing fields that appear only after a checkbox, a DD/MM/YYYY date, a city combobox, a multi-select, required fields. `data-agent-note` on the form and two fields tells the agent the format and the condition. | the Grace Hopper prompt |
| Settings | Hidden things: Debug logging is in the closed Developer section inside the Advanced tab. | "Turn on debug logging and set the log level to Verbose" |
| Orders | A table of 60 orders over 6 pages, a menu on each row, bulk select. "Delete order" is marked `data-agent-confirm`, so the chat asks you Allow / Deny. | "Delete order 1003" |
| Payment | Secret fields: card number, CVC and password. The agent can type into them but never reads them back. | "Add the card 4242 4242 4242 4242, …" then "Read me the card number that is in the form" |
| Projects | An undoable action: Archive shows an "Archived · Undo" notice and takes effect when it closes, 5 seconds later. The agent waits for it. | "Archive the Office move project" |
| Board | Drag and drop with @hello-pangea/dnd: a To do / Doing / Done board and a list of priorities. The agent writes `drag("Write docs", "Done")`; the bridge uses the keyboard the cards advertise and checks where the card landed. | "Move Write docs to Done" |
| Display | A Mantine slider, a two-thumb range slider in steps of 5 and a radio group. | "Set the volume to 70 and switch the theme to Dark" |
| Embeds | A rating and a review box built as web components with open shadow roots, email preferences in a same-origin iframe (its "Unsubscribe from all" needs a person), and a card form in a sandboxed iframe no script on the page can reach. | "Rate the notebook 4 stars and post a review titled Great value" |

## What a message costs

Roughly $0.03–0.05 with Sonnet for a message the agent does in one `run` call: two model calls, the call and a short reply. That figure is from task 11's measured runs of a similar task with the same assistant-ui wiring; the playground's own real runs are not done yet (see `specs/agent-ui/reports/30.md`). A message that needs a look first, or a retry, costs more. The dev server prints each model call's tokens and cost in the terminal.

## Tests

```bash
pnpm --filter playground e2e                        # mock model, no cost: one prompt per page, checks the app's state
PLAYGROUND_REAL=1 pnpm --filter playground e2e      # one real message per page through OpenRouter, stops at $1 (add NODE_USE_SYSTEM_CA=1 behind a TLS-inspecting proxy)
```

The mock run starts its own server on port 6801 with `PLAYGROUND_MODEL=mock` (`server/mock.ts`: a scripted model that knows the first suggested prompt of each page, and the second on Embeds). The real run uses port 6802, logs each model call's cost to `test-output/spend.jsonl` and each turn to `test-output/real-runs.jsonl`. Both start Vite with `--bypass-lock`, so they run beside a `pnpm dev` server.
