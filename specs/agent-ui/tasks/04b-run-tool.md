# 04b: `run`: scripts in the closed box, wired to the bridge

Model: opus. Depends on: 03, 04a. Read with: `README.md`, `_launch-notes.md`.

## Goal

The rest of issue `issues/04-run-scripts-in-a-closed-box.md`: the single doing tool `run`, which takes a short script and runs it in the closed box from 04a with only the bridge's operating and reading abilities handed in, through the permission gate from 03. Then the benchmark rows through `run`, and a conditional task done in one call. After this, `run` is the tool later issues extend (navigation in 05b, rendering in 07).

## Read

- `issues/04-run-scripts-in-a-closed-box.md`: the spec and acceptance criteria (04a already met the escape-suite, CSP and interpreter-choice ones; re-run them, do not redo them).
- `reports/04a.md`, `research/closed-box.md` (API and limits sections), `packages/box/src/index.ts` and `box.ts`.
- `reports/02.md`, `reports/03.md`, and in `packages/bridge/src/`: `index.ts`, `tools.ts`, `runner.ts`, and the permission-gate file 03 names.
- `benchmarks/agent/harness/task.mjs` (how `isCorrect` checks the saved values), `benchmarks/agent/NOTICE.md`, `benchmarks/agent/RESULTS.md`.

## Owned paths

- `packages/bridge/**`, `packages/box/**`, `packages/types/**`
- `benchmarks/agent/**` with the same limits as in 02/03 (upstream "Copied unchanged" files byte-identical; new tasks go in new files; update `NOTICE.md`).

## Do

1. `run` tool: input `{ script }`. Handed into the box: the operating abilities (find by words, fill, choose, toggle, press, expect) and reading abilities (see the screen, find), as async functions the script calls like ordinary browser test code; each acting call waits for the page to settle before the next line, with nothing special written by the agent. Nothing else reaches the box.
2. Result: the same verification result the steps tool returns (per-step changes, what appeared, what is still open, touched values), plus the script's return value (JSON, capped, with a note when cut). A script error returns the message with the line. Budgets from the box stop runaway scripts and say so.
3. Every consequential call inside a script goes through the same permission gate as a step: marks, approval hook, timeout, abort. Test a confirm-marked press refused, then approved, from a script.
4. Tool description written for this project: teach doing the whole task in one script from the words of the task, conditions and loops in the page, returning only what is needed. Decide whether the steps tool stays visible next to `run` (the issue keeps it as the fallback); record the choice and why in `decisions.md` under the `decisions` lock.
5. Benchmark: rows "Base UI + bridge (run)" and "Ark UI + bridge (run)" (only `run` and the reading tools offered), three runs each under the `bench` lock. Then a second task file, the conditional task "in Email, turn off whatever is on", as a new task beside the upstream one (a new `task-*.mjs` with its own prompt and `isCorrect`, selected by a flag; the upstream task stays byte-identical), run three times through `run` and three times through the steps tool on the Base UI screen. Spending limit for this task: $3. Record all in `RESULTS.md` beside the steps-list rows.
6. Browser tests for `run`: conditions, a loop, computing over read values, a script error with its line, budget stop, the gate from a script, and that the box still runs under `script-src 'self'` when loaded from the plugin.

## Out of scope

- Navigation and the app map (05b), rendering components (07). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/box test:browser
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter agent-benchmark typecheck && pnpm --filter agent-benchmark e2e
C=<scratchpad>/uisdk/benchmarks/agent
for f in harness/task.mjs harness/browser.mjs harness/tool.mjs src/settings.ts src/screens/react-base-ui.tsx src/screens/react-ark-ui.tsx src/screens/react-ui-sdk.tsx index.html src/main.ts; do diff -q $C/$f benchmarks/agent/$f; done
```

## Done when

- Every acceptance criterion of issue 04 is met, and the report says how each was checked.
- Report written per `_launch-notes.md`, last line `TASK 04b COMPLETE` or `TASK 04b BLOCKED: <reason>`.
- If context passes about 60%, write `handoffs/04b.md` and stop with `TASK 04b BLOCKED: handoff written`.
