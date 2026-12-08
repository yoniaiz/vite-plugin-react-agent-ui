# 29: AG-UI adapter, an MCP endpoint in the dev server, and real-provider tests

Model: opus. Depends on: 26. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user wants a few more integrations before release. Add two that cover the most: an AG-UI adapter (the protocol CopilotKit, LangGraph, Mastra and others speak) and an MCP endpoint in the dev server (so Claude Code, Cursor or any MCP client can drive the running app through our tools). Then close task 11's caveat: rerun every adapter's real-model test through a real provider API instead of the Claude Code CLI stand-in.

## Read

- `reports/11.md` (how the adapters and their tests work: mock and real model, `apps/connect-examples`), `packages/connect/README.md`, `packages/connect/src/`.
- `research/libraries-and-apis.md` sections on AG-UI, the MCP SDK and "A dev-server MCP endpoint in the plugin".
- `packages/vite-plugin/src/index.ts` (dev-server hooks), `reports/24.md` (what is published and how it builds).
- AG-UI's and the MCP TypeScript SDK's current docs and source at the versions you install; record versions.

## The provider key

- The repository's `.env` holds `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` (`anthropic/claude-sonnet-5.5`). Read them from `.env` at run time only. Never print, log, paste or write the key anywhere (reports, results, transcripts, test output, screenshots); scrub request headers from anything you save. OpenRouter's API is OpenAI-compatible; use the providers each library supports for it (for example `@openrouter/ai-sdk-provider` for AI SDK).
- Spending limit: $3 in total. The key has a $10 limit; stop well before it.

## Owned paths

- `packages/connect/**`, `apps/connect-examples/**`, `packages/vite-plugin/**` (the MCP endpoint only; a new file plus the smallest hook; task 28 does not touch this package).
- Not `packages/bridge/**`, `packages/live/**` (task 28 works there now).

## Do

1. AG-UI: an adapter in `@agent-ui/connect` that exposes the page's tools as AG-UI frontend tools and runs their calls in the page, with stop and "needs a person" as in the other adapters. Mock test end to end, as in 11.
2. MCP: in `vite dev` only, an MCP endpoint served by the plugin (Streamable HTTP, at a path such as `/__agent-ui/mcp`) whose tools are the page's tools, forwarded to an open browser tab of the app and run there; clear errors when no tab is open. Off in production builds, opt-out with an option. Test with the MCP SDK's client, and once with a real MCP client if one is installed here (for example `claude mcp add --transport http`), recording the exact steps a developer would follow.
3. Real-provider runs through OpenRouter for every adapter: plain tool list, AI SDK server, AI SDK in page, assistant-ui, CopilotKit (try a real `CopilotRuntime` server this time if its dependencies allow; say if not), AG-UI, and the MCP endpoint driven by an agent. Same natural task as 11 ("turn off email alerts, switch my plan to Pro and save"), one run each, under the `bench` lock; record correct, tool calls, cost and the exact model id the API returned.
4. Docs: `packages/connect/README.md` sections for AG-UI and MCP, and the root `README.md` "Connecting an agent" list (minimal edit).
5. Builds and packs: `pnpm build` and the tarball for `@agent-ui/connect` include the new entries; `@agent-ui/vite-plugin`'s MCP code is in its dist.

## Verify

```bash
cd <repo>
pnpm build && pnpm typecheck && pnpm test
pnpm --filter @agent-ui/connect test:browser && pnpm --filter @agent-ui/vite-plugin test
grep -rn "sk-or-" . --exclude-dir=node_modules --exclude=.env | head -3 || true
```

## Done when

- AG-UI and MCP work with mock and real flows; every adapter ran once through OpenRouter; the key appears nowhere outside `.env`.
- Report written per `_launch-notes.md`, last line `TASK 29 COMPLETE` or `TASK 29 BLOCKED: <reason>`.
