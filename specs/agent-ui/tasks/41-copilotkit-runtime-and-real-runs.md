# 41: CopilotKit's server runtime, and every adapter through the real provider

Model: opus. Depends on: 29. Read with: `README.md`, `_launch-notes.md`.

## Goal

Task 29 wired seven adapter flows to OpenRouter. On 2026-12-07, with credit on the account, four passed (plain tool list, AI SDK on the server, AI SDK in the page, assistant-ui). CopilotKit with a real `CopilotRuntime` server never reached the model (0 model calls, timed out after 240 s), and AG-UI and MCP never ran because the suite stops at the first failure. Fix CopilotKit's server setup and run all seven flows once. The user approved this (2026-12-07).

## Read

- `reports/29.md`, `reports/11.md`, `packages/connect/README.md`, `packages/connect/test/specs/real-model.spec.ts`, `apps/connect-examples/` (the CopilotKit page and its server route).
- CopilotKit's current docs and source for `CopilotRuntime` at the installed version (`@copilotkit/runtime`), especially how a frontend tool reaches the model through the runtime and what the runtime needs (service adapter, `identifyUser`, endpoint). The run's log showed: "Listing and clearing threads need a caller identity. Pass `identifyUser`…".

## The key

- Read `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` from the repository's `.env` only at run time. Never print, log, save or paste the key. On this network Node needs `NODE_OPTIONS=--use-system-ca` for openrouter.ai.

## Owned paths

- `packages/connect/**`, `apps/connect-examples/**`. Not `packages/bridge/**` or `packages/live/**` (task 38 works there now).

## Do

1. Find why the CopilotKit runtime flow makes no model call (request never sent, wrong agent name, tools not forwarded, the runtime's adapter not configured for OpenRouter, identity required), fix it in the example server and, if the adapter needs it, in `@agent-ui/connect/copilotkit`. Mock test stays green.
2. Make the real-model suite run every flow even when one fails (record each), then run all seven once under the `bench` lock, spending limit $1: plain tool list, AI SDK server, AI SDK in page, assistant-ui, CopilotKit with `CopilotRuntime`, AG-UI, MCP. Record correct, tool calls, cost and the model id the API returned.
3. Update `packages/connect/README.md` (CopilotKit server setup as it really works) and the results section in your report.

## Verify

```bash
cd <repo>
pnpm build && pnpm typecheck && pnpm test
pnpm --filter @agent-ui/connect test:browser
grep -rnoE "sk-or-[A-Za-z0-9_-]{12,}" . --exclude-dir=node_modules --exclude=.env | head -3; echo "key scan done"
```

## Done when

- All seven flows ran once through OpenRouter and are recorded; CopilotKit's runtime flow reaches the model; no key outside `.env`.
- Report written per `_launch-notes.md`, last line `TASK 41 COMPLETE` or `TASK 41 BLOCKED: <reason>`.
