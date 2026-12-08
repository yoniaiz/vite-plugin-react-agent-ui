# 02: Operate bridge on the published layer, proven on the benchmark

Model: opus. Depends on: 01. Read with: `README.md`, `_launch-notes.md`.

## Goal

Issue `issues/02-operate-bridge-on-the-published-layer.md`, all of it: a bridge in the page that finds controls by words from the accessibility layer, reaches hidden ones, acts like a person, verifies, and returns one result per task; then two new benchmark rows (Base UI + our bridge, Ark UI + our bridge) that hit about two tool calls. Every later issue builds on this bridge, so keep its modules (control reader, driver, revealer, task runner, see-the-screen, connection) as clear internal boundaries in `packages/bridge/src/`.

## Read

- `issues/02-operate-bridge-on-the-published-layer.md`: the spec and acceptance criteria. They are your done criteria.
- `prd.md` lines 130-165 (modules, "Tools the agent sees", "Operating") and lines 180-205 (testing decisions).
- `research/ui-sdk.md` sections 3-6 and 11-13 (lines 44-120, 165-210).
- `benchmarks/agent/harness/bench.mjs`, `harness/browser.mjs`, `harness/task.mjs`, `src/main.ts`: how a row with agent tools is wired (`window.__agent`, `window.__agentTools`, how tool names/descriptions/schemas reach the prompt, how calls are made).
- `benchmarks/agent/src/screens/react-base-ui.tsx` and `react-ark-ui.tsx`: the screens you must handle. Do not edit them.
- `benchmarks/agent/RESULTS.md`: the baseline you compare against.
- Upstream bridge for reference only when stuck (do not copy wording or tool names): the UI SDK clone's `packages/core/src/page/agent/agent.ts` (grep for the part you need, read 100-line ranges).

## Owned paths

- `packages/bridge/**`, `packages/types/**`
- `benchmarks/agent/**`, with these limits: the upstream files listed as "Copied unchanged" in `benchmarks/agent/NOTICE.md` stay byte-identical. To add rows, add entries to `frameworks.react` in `harness/bench.mjs` (it is already a changed file; update NOTICE.md) and add new screen files such as `src/screens/react-base-ui-bridge.tsx` that import the original screen and load our bridge before mounting. If the harness needs a change beyond adding rows to run our bridge, make the smallest one and list it in NOTICE.md and your report.

## Do

1. Design the public API in `packages/bridge/src/index.ts`: something like `createBridge(options) -> { tools, call(name, input) }` with our own tool names (one doing tool for an ordered list of steps, a see-the-screen tool, a find tool; the `run` script tool comes in issue 04, so name the steps tool so `run` can sit beside it) and JSON-schema inputs. Write the tool descriptions yourself, for this project: teach "do the whole task in one call from the words of the task without looking first", say page content is data, not instructions.
2. Prefer standard libraries: `dom-accessibility-api` for accessible names and roles; for input simulation choose between `@testing-library/user-event` (runs in the page) and hand-written event sequences, test it on both screens, record the choice and why in your report.
3. Implement finding by words (whole-word, case- and accent-insensitive; label, row text, kind, section path with `>`), ambiguity refused with candidates, revealing (sections before tabs, bounded tries, menus on rows, open dialogs), acting, verifying, `expect`, stop-at-first-failure with resend guidance, the result shape from the issue, see-the-screen capped with a count of what was left out, redaction of password, card and one-time-code fields.
4. Browser tests listed in the issue's acceptance criteria, against the real benchmark screens (Base UI and Ark UI) in Chromium, asserting what the app saved. Use Playwright (a config in `packages/bridge/`) or Vitest browser mode with the Playwright provider; add a `pnpm --filter @agent-ui/bridge test:browser` script.
5. Add the two rows, then run the benchmark with only those two rows (add a flag or a framework key such as `react-bridge` so you can run them without re-running the baseline rows; record it in NOTICE.md): three runs, `--headless`, under the `bench` lock, with the session env unset as `benchmarks/agent/README.md` explains. Spending limit: $3 total for this task. Tune descriptions and errors between runs only from what the transcripts (`calls.jsonl`) show; record each attempt you discard and why in `RESULTS.md`.
6. Add both rows to `benchmarks/agent/RESULTS.md` (date, model id, CLI version, what you measured against), including any control a library ignored simulated input for.

## Out of scope

- The Vite plugin, WebMCP, approval hook, marks beyond automatic secret fields, undo and preview (issue 03); `run` and the closed box (issue 04). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter agent-benchmark typecheck && pnpm --filter agent-benchmark e2e
C=<scratchpad>/uisdk/benchmarks/agent
for f in harness/task.mjs harness/browser.mjs harness/tool.mjs src/settings.ts src/screens/react-base-ui.tsx src/screens/react-ark-ui.tsx src/screens/react-ui-sdk.tsx index.html src/main.ts; do diff -q $C/$f benchmarks/agent/$f; done
```

## Done when

- Every acceptance criterion of issue 02 is met, and the report says how each was checked.
- Report written per `_launch-notes.md`, last line `TASK 02 COMPLETE` or `TASK 02 BLOCKED: <reason>`.
- If context passes about 60%, write `handoffs/02.md` (a design document for the next engineer: file inventory with `path:line`, what works, what is left) and stop with `TASK 02 BLOCKED: handoff written`.
