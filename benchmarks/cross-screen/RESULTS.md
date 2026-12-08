# Cross-screen benchmark: results

## Release run, 2026-12-08 (code hash 6d36014e)

Task 43. One run of every benchmark on the frozen 0.1.0 release code, with nothing changed. These are the numbers to quote for the release. The task is described under "The task" below.

| | |
| --- | --- |
| Code | `packages/*/src`, combined hash `6d36014ebb6289db04a15d900a20cb134efff4ae`, the same before and after the runs; see [`../results/2026-12-08-43-release/code-version.txt`](../results/2026-12-08-43-release/code-version.txt) |
| Command | `node bench.mjs --only agent --runs 3 --headless --model sonnet --out <abs path>/results/2026-12-08-43-release`, run in `harness/` under the `bench` lock, with the session environment unset |
| Model | every run reports `claude-sonnet-5-5`; CLI 2.1.339 |
| Raw results | [`results/2026-12-08-43-release/`](results/2026-12-08-43-release/) |
| Spent | $0.064 for the 3 runs, plus $0.081 for the start-up check |

| Row | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- |
| Demo, browser tools (2026-12-05, not rerun) | 10 | 45.7k | 20 s | 159.9k | $0.104 | 3/3 |
| **Demo + plugin, our tools** | **2** | **1.8k** | **8 s** | **24.0k** | **$0.018** | **3/3** |

Medians; calls include `done`. Calls per run: 2, 2, 3. Every call was `run` or `done`. No script failed, and no run called `see_app`, `see_screen` or `find` as a tool. Runs 1 and 2 did both screens in one script. Run 3 wrote one script per screen, and each `go` reached its screen on the first try. Task 23's median was 3 calls (3, 2, 3).

## Phase 1 final run, 2026-12-06 (code hash a25c356e)

Task 23. One run of every benchmark on one version of the code, with nothing changed. These are the numbers to quote for phase 1. The task is described under "The task" below.

| | |
| --- | --- |
| Code | `packages/*/src`, combined hash `a25c356e4f748faf35b4e2a6fef79edae023b087`, the same before and after the runs; see [`../results/2026-12-06-23-final/code-version.txt`](../results/2026-12-06-23-final/code-version.txt) |
| Command | `node harness/bench.mjs --only agent --runs 3 --headless --model sonnet --out <abs path>/results/2026-12-06-23-final`, run in this folder under the `bench` lock, with the session environment unset |
| Model | every run reports `claude-sonnet-5-5`; CLI 2.1.337 |
| Raw results | [`results/2026-12-06-23-final/`](results/2026-12-06-23-final/) |
| Spent | $0.056 for the 3 runs, plus $0.082 for the start-up check |

| Row | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- |
| Demo, browser tools (2026-12-05, not rerun) | 10 | 45.7k | 20 s | 159.9k | $0.104 | 3/3 |
| **Demo + plugin, our tools** | **3** | **1.8k** | **10 s** | **31.7k** | **$0.019** | **3/3** |

Medians; calls include `done`. Calls per run: 3, 2, 3. Every call was `run` or `done`. No script failed, and no run called `see_app`, `see_screen` or `find` as a tool. Run 2 did both screens in one script. Runs 1 and 3 chose to write one script per screen, and each `go` reached its screen on the first try.

Everything below this section is from earlier tasks.

Date: 2026-12-05. Model: `claude-sonnet-5-5` (from the CLI's `modelUsage`, recorded per run). CLI: Claude Code 2.1.337. Harness: `harness/bench.mjs`, which reuses `benchmarks/agent/harness/browser.mjs` (the browser and the page's own tools) and `tool.mjs` (the one command) by import, unchanged.

## The task

The demo app (`apps/demo`) opens on the Dashboard. The agent must:

- in the Slack notifications, turn on Weekly digest and turn off Deploy failures, leaving Email as it is;
- on the invoice INV-1009, set the note to "Called customer" and save it.

Neither screen has been opened. The invoice's route is `/invoices/:id` and its id (`1009`) is not its number, so the agent has to reach it through the list. The check (`harness/task.mjs`, `isCorrect`) reads the app's store when the agent runs `done`, without a reload, through `harness/state.js`, which the benchmark's own Vite config injects (the demo's source is untouched). It passes only if Slack's Weekly digest is on and Deploy failures is off, invoice 1009's note is "Called customer", and every other notification, invoice, team member, profile field and customer is exactly as at the start. `e2e/check.spec.ts` checks the check before any model run: it refuses the untouched app, a half-done task and a task done with one extra change, and accepts the reference script.

Rows: **browser tools** (the upstream benchmark's snapshot, click, type, press) and **our tools** (`run`, `see_screen`, `find`, `see_app`, from the plugin's one line). Same prompt, rules and system prompt for both. The window is 1280 px wide so the demo's sidebar shows.

## Results (3 runs each, `results/2026-12-05`)

| Row | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- |
| Demo, browser tools | 10 | 45.7k | 20 s | 159.9k | $0.104 | 3/3 |
| Demo + plugin, our tools | 3 | 1.7k | 10 s | 30.9k | $0.018 | 3/3 |

Medians. Tool calls count `done`, as in the upstream harness.

Per run, our row: 3, 3, 2 calls. No run called `see_app`, `see_screen` or `find` as a tool: no exploring. Every call was `run` or `done`.

- Run 3: one script did both screens (`go("Slack notifications")`, the two toggles, `go("Invoices")`, `press("INV-1009")`, `fill("Note", …)`, a save found and pressed in the script), then `done`.
- Run 1: the first script left out the first `go` and failed on line 1. The failure named the screen from the app map: `The app map has it on another screen: /settings/notifications (switch "Weekly digest" in Slack): go("/settings/notifications")`. The second script started with that `go` and did everything.
- Run 2: the model split the task on purpose. The first script did Slack and returned what it had found to read it back. The second did the invoice.

Browser tools: 10, 11, 10 calls, each a snapshot or a click plus the snapshot it returns.

**Against the target** (correct 3/3, two or fewer tool calls, no exploring): correct 3/3 and no exploring are met. Two or fewer calls with `done` counted is met in one run of three; without `done`, every run used two or fewer. The two extra calls came from a missing `go`, which the map hint fixed in one call, and from the model choosing to read back before going on.

## Attempts discarded

- `results/2026-12-05-try1` (1 run, both rows): our row used 3 calls. The model split the task only to check whether the notifications screen has a save button: its first script returned `find("", { closed: true })`. The `run` description then gained one sentence: check in the script what you would otherwise check in a second call, with a guarded save as the example.
- `results/2026-12-05-try2` (2 runs, our row only): 2 calls in both.

## Spend

$0.33 for the final set, $0.20 for the attempts, and the harness's start-up check three times (about $0.08 each). About $0.77 of the $3 limit.

## Run it

```bash
pnpm --filter cross-screen-benchmark e2e
pnpm --filter cross-screen-benchmark bench --runs 3 --headless --out "$PWD/benchmarks/cross-screen/results/<date>"
```

`--only browser` or `--only agent` runs one row. Take the `bench` lock first (`specs/agent-ui/_launch-notes.md`).

## Validation, 2026-12-06: a smaller model

Task 18. The same task, prompt and check with `--model haiku`. The CLI reports `claude-haiku-5-5` for every run. Our row ran on the workspace `packages/` as of task 16, so its tool descriptions include task 13's look-first sentence and task 12's changes. The Sonnet rows below are from 2026-12-05, before those.

Command: `pnpm --filter cross-screen-benchmark bench --model haiku --runs 3 --headless --out <abs path>/results/2026-12-06-validation-haiku`, under the `bench` lock.

| Model | Row | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Sonnet (2026-12-05) | Demo, browser tools | 10 | 45.7k | 20 s | 159.9k | $0.104 | 3/3 |
| Sonnet (2026-12-05) | Demo + plugin, our tools | 3 | 1.7k | 10 s | 30.9k | $0.018 | 3/3 |
| **Haiku** | Demo, browser tools | **12** | **65.0k** | **26 s** | **276.1k** | **$0.010** | **3/3** |
| **Haiku** | Demo + plugin, our tools | **7** | **7.0k** | **20 s** | **87.2k** | **$0.003** | **3/3** |

Medians; calls include `done`. Per run, browser: 12, 12, 10; ours: 9, 6, 7.

Both rows are correct in every run. With our tools Haiku uses about half the calls, a ninth of the text and a third of the tokens of browser tools, but more than twice Sonnet's calls. The transcripts show why. Haiku looks first (`see_app` once to three times, `see_screen` once). It writes one script per screen and often returns what it read before acting. Run 1 also spent a script on `find("Slack")` before its first `go`. No script failed on the bridge. Every extra call was a look the model chose.

## Component names A/B, 2026-12-06

Task 28 ran this task on both arms: A is the code as it was, B added the app component behind each control to `see_screen`, `find` and script items. B was not kept. The full write-up is in [`../component-names/RESULTS.md`](../component-names/RESULTS.md).

Command: `node harness/bench.mjs --only agent --runs 3 --headless --model sonnet`, under the `bench` lock. Every run reports `claude-sonnet-5-5`; CLI 2.1.337.

| Arm | Tool calls (each run) | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- |
| A | 3 (2, 3, 3) | 1.8k | 9 s | 31.6k | $0.017 | 3/3 |
| B | 3 (3, 3, 3) | 1.8k | 10 s | 31.6k | $0.017 | 3/3 |

Raw results: [`results/2026-12-06-28-A/`](results/2026-12-06-28-A/), [`results/2026-12-06-28-B/`](results/2026-12-06-28-B/).
