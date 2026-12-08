# 11: Agent connections: adapters, discovery and a skill, tested across libraries and protocols

Model: opus. Depends on: 08b (the tool set, including rendering and events, is final by then). Read with: `README.md`, `_launch-notes.md`.

## Goal

Make "any agent can use it" true in practice, not only for agents wired by hand. Three parts: thin adapters that turn the bridge's tools into the tool format of common agent SDKs and chat libraries; a discovery pointer so an agent that is only driving the browser learns the page has tools; and a short skill for coding and browser agents. Each is tested end to end with a real flow, so we know it works, not only that it type-checks.

Added by the user on 2026-12-05. From `decisions.md` ("a set of tools any agent can use, with thin adapters per connection") and PRD user stories 59-62.

## Read

- `decisions.md` "Tools" and the "Agents connect in v1 through a plain JavaScript API on the page, plus WebMCP" default.
- `prd.md` user stories 59-62 (lines 107-113) and module 12 (lines 130-150).
- `reports/03.md` (JavaScript API, WebMCP, approval hook), `reports/08b.md` (events back to the agent, `wait_event`), `reports/10fb.md` (the runtime is pre-bundled as `virtual:agent-ui/core`), `packages/bridge/src/index.ts` and `tools.ts`.
- The current docs of each SDK and library you adapt, at the version you install; record versions.

## Owned paths

- `packages/connect/**` (new package `@agent-ui/connect`, one entry point per adapter, for example `@agent-ui/connect/ai-sdk`)
- `packages/vite-plugin/**` only for the discovery pointer (list the change). Task 09 edits the plugin at the same time: keep your change small and in its own file where possible, re-read any shared file right before editing it, and run the plugin tests before you finish.
- `skills/agent-ui/**` (new: the skill)
- `apps/connect-examples/**` (new: small example apps, one per flow, each a normal app that uses the plugin line plus the adapter)

## Do

1. Adapters, each a few lines for the app developer, each passing the tool names, descriptions and schemas through unchanged and executing calls in the page:
   - Vercel AI SDK (client-side tool execution with `useChat`, and the server-model pattern where the model runs on a server and tool calls run in the browser, PRD story 60);
   - assistant-ui (frontend tools);
   - one more popular in-app agent library (for example CopilotKit's frontend actions), chosen by adoption; say why;
   - a plain OpenAI/Anthropic-style tool list (`{ name, description, input_schema }`) for anything else.
   Approval: each adapter passes stopping a turn through to the bridge's abort signal, and routes "needs a person" to the library's own confirmation UI where it has one. Events from rendered UI (08b) reach the agent through the library's mechanism where it can push, and the wait call where it cannot.
2. Discovery for agents that only drive the browser: the plugin adds a `<meta name="...">` pointer and a `/llms.txt` entry (only if the app has none; never overwrite the app's) saying the page exposes agent tools at `window.agentUI` and how to list them. Check whether any convention or draft exists for this (WebMCP discovery, `llms.txt`, `.well-known` proposals) as of today and follow it; record what you found with dates and sources.
3. A skill `skills/agent-ui/SKILL.md` for coding and browser agents (Claude Code with Playwright MCP, Claude in Chrome and similar): check for the pointer or `window.agentUI`, list the tools, then use `run` instead of clicking. Short, testable.
4. Tests, each an end-to-end flow on the demo app or an example app, asserting the app's resulting state:
   - each adapter with its library's mock or test model (no cost), driving a tool call through to the page and back;
   - each adapter once with a real model (the Claude Code CLI or an API the user's machine already has configured; no new keys), under the `bench` lock, spending limit $3 for the whole task;
   - WebMCP through the 03 stand-in and, if this machine's Chrome has the WebMCP flag or origin trial, the real browser API;
   - a browser-driving agent (the benchmark's browser-tools loop) given the demo with and without the skill and pointer: record whether it finds and uses the tools, and the call counts.
5. `packages/connect/README.md`: one short section per connection with the exact lines to add.

## Out of scope

- A chat window of our own, model calls inside the package, hosting. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/connect test:browser
```

## Done when

- Every adapter and flow above has a passing end-to-end test and one real-model run recorded; discovery findings are recorded with sources; the skill is tested with a browser-driving agent.
- Report written per `_launch-notes.md`, last line `TASK 11 COMPLETE` or `TASK 11 BLOCKED: <reason>`.
