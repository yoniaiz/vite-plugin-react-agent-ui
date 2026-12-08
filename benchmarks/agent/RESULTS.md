# Results

## Release run, 2026-12-08 (code hash 6d36014e)

Task 43. One run of every benchmark on the frozen 0.1.0 release code, with nothing changed. These are the numbers to quote for the release.

| | |
| --- | --- |
| Code | `packages/*/src`, 112 files. `find packages/*/src -type f \| sort \| xargs shasum \| shasum` gives `6d36014ebb6289db04a15d900a20cb134efff4ae`, the same before and after the runs. Sizes and per-file hashes are in [`../results/2026-12-08-43-release/code-version.txt`](../results/2026-12-08-43-release/code-version.txt) |
| Command | `node harness/bench.mjs --framework react-bridge-run --runs 3 --headless --model sonnet --out <abs path>/results/2026-12-08-43-release`, run in this folder under the `bench` lock, with the session environment unset |
| Model | every run reports `claude-sonnet-5-5`; CLI 2.1.339 |
| Task | the original settings task |
| Raw results | [`results/2026-12-08-43-release/`](results/2026-12-08-43-release/) |
| Spent | $0.144 for the 6 runs, plus $0.081 for the start-up check |

| Library | Tools | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Base UI | Browser (2026-12-05 baseline below) | 17 | 41.0k | 28 s | 297.0k | $0.131 | 3/3 |
| Base UI | **Bridge through `run`** | **2** | **2.9k** | **10 s** | **24.0k** | **$0.017** | **3/3** |
| Ark UI | Browser (2026-12-05 baseline below) | 18 | 38.7k | 33 s | 309.5k | $0.135 | 3/3 |
| Ark UI | **Bridge through `run`** | **2** | **1.9k** | **10 s** | **23.3k** | **$0.015** | **3/3** |

Medians of three runs; calls include `done`. Every run took 2 calls on both rows: one `run` with the whole task, then `done`. Text read is 1.9k or 2.9k per run. The extra 1k is the model's choice: in three of the six runs it ended its script with `return await see()`. The first run of each row cost $0.041, because it wrote the prompt cache. The browser rows were not rerun, because they don't use our code.

## Phase 1 final run, 2026-12-06 (code hash a25c356e)

Task 23. One run of every benchmark on one version of the code, with nothing changed. These are the numbers to quote for phase 1.

| | |
| --- | --- |
| Code | `packages/*/src`, 99 files. `find packages/*/src -type f \| sort \| xargs shasum \| shasum` gives `a25c356e4f748faf35b4e2a6fef79edae023b087`, the same before and after the runs. Sizes and per-file hashes are in [`../results/2026-12-06-23-final/code-version.txt`](../results/2026-12-06-23-final/code-version.txt) |
| Command | `node harness/bench.mjs --framework react-bridge-run --runs 3 --headless --model sonnet --out <abs path>/results/2026-12-06-23-final`, run in this folder under the `bench` lock, with the session environment unset |
| Model | every run reports `claude-sonnet-5-5`; CLI 2.1.337 |
| Task | the original settings task |
| Raw results | [`results/2026-12-06-23-final/`](results/2026-12-06-23-final/) |
| Spent | $0.089 for the 6 runs, plus $0.003 for the start-up check |

| Library | Tools | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Base UI | Browser (2026-12-05 baseline below) | 17 | 41.0k | 28 s | 297.0k | $0.131 | 3/3 |
| Base UI | **Bridge through `run`** | **2** | **1.9k** | **9 s** | **22.8k** | **$0.015** | **3/3** |
| Ark UI | Browser (2026-12-05 baseline below) | 18 | 38.7k | 33 s | 309.5k | $0.135 | 3/3 |
| Ark UI | **Bridge through `run`** | **2** | **1.9k** | **10 s** | **22.7k** | **$0.015** | **3/3** |

Medians of three runs; calls include `done`. Every run took 2 calls on both rows: one `run` with the whole task, then `done`. The browser rows were not rerun, because they don't use our code.

Everything below this section is from earlier tasks.

UI SDK's agent benchmark, React rows, run here unchanged (see [`NOTICE.md`](NOTICE.md)). This is the baseline later rows with our bridge are compared against.

## Setup

| | |
| --- | --- |
| Date | 2026-12-05 |
| Source | `vercel-labs/ui` at `f7d6fed914f61d10928bbf66fa23ca56e13cb197`, `@ui-sdk/core` and `@ui-sdk/react` `0.1.0-beta.24` |
| Model | alias `sonnet` (the harness default); the CLI resolved it to `claude-sonnet-5-5` |
| Claude Code CLI | 2.1.337 |
| Browser | Playwright 1.65.2, Chromium build v1255, headless, width 480 (default) |
| Command | `pnpm --filter agent-benchmark bench --framework react --runs 3 --headless --out <abs path>/results/2026-12-05-baseline` |
| Runs | 3 per row, the four rows in parallel within each run |

The harness does not keep the CLI's run JSON, so the model id comes from a one-off `claude -p "Reply with ok." --output-format json --model sonnet` in the same environment, kept in [`results/2026-12-05-baseline/model-probe.json`](results/2026-12-05-baseline/model-probe.json) (`modelUsage` key `claude-sonnet-5-5`).

The harness was started from inside a Claude Code session, so that session's environment variables (`CLAUDECODE`, `CLAUDE_EFFORT`, `CLAUDE_CODE_*`, `CLAUDE_PID`, `AI_AGENT`) were unset for the command, so the agents ran as they would from a plain terminal.

## Medians of three runs

Ours, 2026-12-05, beside UI SDK's published numbers (Sonnet through Claude Code, 2026-11-24).

| Library | Tools | Tool calls | | Text read | | Time | | Tokens | | Cost | | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | **ours** | theirs | **ours** | theirs | **ours** | theirs | **ours** | theirs | **ours** | theirs | **ours** |
| Base UI | Browser | **17** | 17 | **41.0k** | 41.0k | **28 s** | 56 s | **297.0k** | 291.1k | **$0.131** | $0.138 | 3/3 |
| Ark UI | Browser | **18** | 19 | **38.7k** | 39.8k | **33 s** | 58 s | **309.5k** | 330.3k | **$0.135** | $0.143 | 3/3 |
| ui-sdk | Browser | **17** | 17 | **41.3k** | 41.3k | **26 s** | 59 s | **299.4k** | 293.8k | **$0.132** | $0.140 | 3/3 |
| ui-sdk | Agent | **2** | 2 | **2.2k** | 2.3k | **9 s** | 13 s | **23.7k** | 21.8k | **$0.017** | $0.021 | 3/3 |

Every one of the 12 runs was correct: the page saved once with exactly the requested values (`isCorrect` in `harness/task.mjs`). UI SDK also reports every published run correct.

Tool calls, text read and tokens match theirs closely. Time is about half of theirs for the browser rows. The task, prompt and screens are the same, so the likely cause is the model behind the `sonnet` alias or the API's speed on the day; their readme does not name the exact model id.

## Every run

| Run | Library | Tools | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Base UI | Browser | 17 | 41.0k | 28 s | 297.0k | $0.150 | yes |
| 1 | Ark UI | Browser | 18 | 38.7k | 33 s | 309.5k | $0.148 | yes |
| 1 | ui-sdk | Browser | 17 | 41.3k | 26 s | 299.7k | $0.152 | yes |
| 1 | ui-sdk | Agent | 2 | 2.2k | 9 s | 23.7k | $0.041 | yes |
| 2 | Base UI | Browser | 19 | 46.1k | 41 s | 270.9k | $0.115 | yes |
| 2 | Ark UI | Browser | 19 | 39.8k | 32 s | 335.6k | $0.135 | yes |
| 2 | ui-sdk | Browser | 17 | 41.3k | 28 s | 261.9k | $0.121 | yes |
| 2 | ui-sdk | Agent | 2 | 2.2k | 9 s | 23.7k | $0.017 | yes |
| 3 | Base UI | Browser | 17 | 41.0k | 27 s | 297.0k | $0.131 | yes |
| 3 | Ark UI | Browser | 18 | 38.7k | 33 s | 309.5k | $0.129 | yes |
| 3 | ui-sdk | Browser | 17 | 41.3k | 26 s | 299.4k | $0.132 | yes |
| 3 | ui-sdk | Agent | 2 | 2.2k | 9 s | 23.7k | $0.017 | yes |

Run 1 costs more than runs 2 and 3 with the same token counts, most likely because the prompt cache was written in run 1 and read in the later runs.

Total model cost of the 12 runs: $1.29, in line with UI SDK's estimate of about $1.30. The harness's own start-up check and the model probe add about $0.08 each.

## Raw results

- [`results/2026-12-05-baseline/results.json`](results/2026-12-05-baseline/results.json): every run, the medians and each agent's final message.
- `results/2026-12-05-baseline/<run>/<screen>-<tools>/calls.jsonl`: every tool call each agent made, with its arguments, timing and how many characters it returned.

## Our bridge on Base UI and Ark UI (issue 02)

The same task, prompt, system prompt and screens, with our bridge (`packages/bridge`) loaded on the unchanged Base UI and Ark UI screens. The agent gets our three tools (`operate`, `see_screen`, `find`) in place of the browser tools. Nothing in either screen was rewritten or wrapped.

| | |
| --- | --- |
| Date | 2026-12-05 |
| Model | alias `sonnet`; the CLI resolved it to `claude-sonnet-5-5` ([`results/2026-12-05-bridge/model-probe.json`](results/2026-12-05-bridge/model-probe.json)) |
| Claude Code CLI | 2.1.337 |
| Commit | none yet: this folder is not a git repository. Harness from `vercel-labs/ui` at `f7d6fed914f61d10928bbf66fa23ca56e13cb197`; bridge as in `packages/bridge/src` on 2026-12-05 |
| Browser | Playwright 1.65.2, Chromium build v1255, headless, width 480 |
| Command | `pnpm --filter agent-benchmark bench --framework react-bridge --runs 3 --headless --out <abs path>/results/2026-12-05-bridge`, with the session environment unset as above |
| Compared with | the ui-sdk agent row above, from the same day, model and machine |

### Medians of three runs

| Library | Tools | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Base UI | **our bridge** | **2** | **1.9k** | **9 s** | **21.6k** | **$0.016** | 3/3 |
| Ark UI | **our bridge** | **2** | **1.9k** | **9 s** | **21.6k** | **$0.016** | 3/3 |
| ui-sdk | ui-sdk agent (baseline above) | 2 | 2.2k | 9 s | 23.7k | $0.017 | 3/3 |

Against the ui-sdk agent row: the same number of calls, tokens at 0.91 times, time at 1.0 times. Every run is one `operate` call that does the whole task including the save, then `done`.

| Run | Library | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Base UI + bridge | 2 | 1.9k | 9 s | 21.6k | $0.029 | yes |
| 1 | Ark UI + bridge | 2 | 1.9k | 10 s | 21.6k | $0.029 | yes |
| 2 | Base UI + bridge | 2 | 1.9k | 9 s | 21.6k | $0.015 | yes |
| 2 | Ark UI + bridge | 2 | 1.9k | 9 s | 21.6k | $0.016 | yes |
| 3 | Base UI + bridge | 2 | 1.9k | 9 s | 21.6k | $0.016 | yes |
| 3 | Ark UI + bridge | 2 | 1.9k | 9 s | 21.6k | $0.015 | yes |

### Controls a library ignored simulated input for

None. Typing, choosing, toggling and pressing were done with `@testing-library/user-event` (pointer and keyboard events dispatched in the page) on every control both screens use: text field, select, menu trigger and menu items, alert dialog buttons, tabs, accordion triggers and switches. Each library's own behaviour ran and every change took. Two things the bridge has to know, both from the published layer: Ark's switch is a visually hidden checkbox (the bridge clicks its label, as a person does), and Ark keeps closed tabs, sections and menus in the page with `hidden`, while Base UI removes them.

### Attempts discarded

Descriptions and error messages were tuned between attempts only from what the transcripts (`calls.jsonl`) and the agents' final messages showed. All attempts were correct; they are kept in `results/`.

| Attempt | Runs | Calls (Base UI / Ark UI) | What the transcripts showed | What changed |
| --- | --- | --- | --- | --- |
| [`try1`](results/2026-12-05-bridge-try1/results.json) | 1 | 7 / 5 | The model planned from the task's words: `"Priya Shah > Role"` choose `"Admin"` (the screen has a row menu with "Make admin"), `"Confirm"` for the dialog (its button reads "Remove"), and `"Email notifications > …"` (the section is "Email" inside the tab "Notifications"). Each failed with a correct message and cost a call. | A place may be named by words from nested places together; `choose` on a row with a menu presses the menu item holding the value; "Confirm", "OK" or "Yes" in a modal dialog presses its one button that isn't Cancel or Close; when the row is found but the item isn't, the error says what the row's menu holds; long "closed places hold" lists are grouped. |
| [`try2`](results/2026-12-05-bridge-try2/results.json) | 1 | 3 / 2 | The Base UI agent left the save for a second call, citing the prompt's rule to check every value before saving. | The `operate` description says a save placed last runs only after every change before it is checked, so that is the check. |
| [`try3`](results/2026-12-05-bridge-try3/results.json) | 3 | median 3 / 2 | In two Base UI runs the model planned no confirm step (the task says only "confirm when asked"), so the call stopped at the open dialog and a second call finished. | The description says to add a "Confirm" step after the step that asks. |
| [final](results/2026-12-05-bridge/results.json) | 3 | 2 / 2 | One call for the task, one `done`, in every run. | |

The harness prompt's example line names a `query` tool (`task.mjs`, unchanged); no agent tried it.

### Cost of this work

Benchmark rows: $0.37 across the four attempts (12 row runs). The harness's start-up check (four times) and the model probe cost about $0.08 each, about $0.78 in all.

## Our bridge from the plugin line on Base UI (issue 03)

The Base UI row with the bridge supplied only by the plugin line: `agentUI()` from `@agent-ui/vite-plugin` in `vite.config.ts` (mode `agent-ui`). The screen is the unchanged `react-base-ui`, the same one the baseline's Base UI browser row uses; no bridge screen file is involved. The harness reaches the bridge as before through `window.__agent` (see `NOTICE.md` for the one alias that does this).

Plugin rows measured before 08b (2026-12-06) ran without the `wait_event` tool, which the plugin now lists on every page that can render.

| | |
| --- | --- |
| Date | 2026-12-05 |
| Model | alias `sonnet`, Claude Code CLI 2.1.337, same machine and day as the rows above. No new model probe was taken. |
| Bridge | `packages/bridge/src` with issue 03's permission gate. The `operate` and `see_screen` descriptions gained one sentence each about controls that need a person. |
| Command | `pnpm --filter agent-benchmark bench --framework react-plugin --runs 3 --headless --out <abs path>/results/2026-12-05-plugin`, with the session environment unset as above |

| Library | Tools | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Base UI | **our bridge, from the plugin line** | **2** | **1.9k** | **9 s** | **21.8k** | **$0.016** | 3/3 |
| Base UI | our bridge, loaded by hand (issue 02, above) | 2 | 1.9k | 9 s | 21.6k | $0.016 | 3/3 |

| Run | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 2 | 1.9k | 9 s | 21.8k | $0.029 | yes |
| 2 | 2 | 1.9k | 9 s | 21.8k | $0.016 | yes |
| 3 | 2 | 1.9k | 9 s | 21.8k | $0.016 | yes |

The same call count and correctness as issue 02. Every run is one `operate` call for the whole task, then `done`. The 0.2k more tokens are the two added description sentences. Files: [`results/2026-12-05-plugin/results.json`](results/2026-12-05-plugin/results.json) and each run's `calls.jsonl`.

A first start failed before any row ran: Vite 8 refused to start a second dev server for this folder while a check server of mine was still up ("Found another Vite dev process for this project"). Only the harness's start-up check had run. Cost: about $0.06 for the three rows, plus the start-up check twice (about $0.08 each), about $0.22 in all.

A production build in the same mode works too: `pnpm --filter agent-benchmark e2e` builds it, serves it with `vite preview` and runs the whole task through the built bridge (`e2e/plugin-build.spec.ts`).

## Through `run`: the task as one script (issue 04b)

The same task, prompt, system prompt and unchanged Base UI and Ark UI screens, with the bridge's default tools: `run` (a short script run in the closed box, `packages/box`), `see_screen` and `find`. `operate` is not offered. Screens `react-base-ui-bridge-run` and `react-ark-ui-bridge-run`.

| | |
| --- | --- |
| Date | 2026-12-05 |
| Model | alias `sonnet`, Claude Code CLI 2.1.337, same machine and day as the rows above. No new model probe was taken. |
| Bridge | `packages/bridge/src` with `run` (`src/script.ts`) and its description in `src/tools.ts` as on 2026-12-05 |
| Command | `pnpm --filter agent-benchmark bench --framework react-bridge-run --runs 3 --headless --out <abs path>/results/2026-12-05-run`, with the session environment unset as above |

### Medians of three runs

| Library | Tools | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Base UI | **our bridge, `run`** | **2** | **1.9k** | **9 s** | **22.1k** | **$0.015** | 3/3 |
| Ark UI | **our bridge, `run`** | **2** | **1.9k** | **9 s** | **22.1k** | **$0.015** | 3/3 |
| Base UI | our bridge, steps list (issue 02, above) | 2 | 1.9k | 9 s | 21.6k | $0.016 | 3/3 |
| Ark UI | our bridge, steps list (issue 02, above) | 2 | 1.9k | 9 s | 21.6k | $0.016 | 3/3 |

| Run | Library | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Base UI + bridge (run) | 2 | 1.9k | 9 s | 22.0k | $0.028 | yes |
| 1 | Ark UI + bridge (run) | 2 | 1.9k | 9 s | 22.1k | $0.029 | yes |
| 2 | Base UI + bridge (run) | 2 | 1.9k | 9 s | 22.1k | $0.015 | yes |
| 2 | Ark UI + bridge (run) | 2 | 1.9k | 9 s | 22.1k | $0.015 | yes |
| 3 | Base UI + bridge (run) | 2 | 1.9k | 8 s | 22.1k | $0.015 | yes |
| 3 | Ark UI + bridge (run) | 2 | 1.9k | 9 s | 22.0k | $0.015 | yes |

Every run is one `run` call holding the whole task as eight awaited lines, the save last, then `done`. The model wrote the same words it wrote for `operate` (`"Priya Shah > Role"` with `choose`, `"Email notifications > …"`, `"Confirm"`, `"Save"`). The 0.5k more tokens are the longer `run` description. Files: [`results/2026-12-05-run/results.json`](results/2026-12-05-run/results.json) and each run's `calls.jsonl`.

## A task that needs a condition: "in Email, turn off whatever is on" (issue 04b)

A second task in its own file, `harness/task-email-off.mjs`, selected with `--task email-off`; `harness/task.mjs` is unchanged. The prompt is the upstream one with only the task lines changed: "in the Email notifications, turn off whatever is on. Leave the Slack notifications and everything else as they are. Then save the settings." Its `isCorrect` wants one save with every Email switch off and everything else as at the start. At the start Deploy failures is off and Weekly digest and Mentions are on, so the agent can't write the steps from the task's words alone: it has to read the switches.

Both rows run on the unchanged Base UI screen in the same run: one with `run`, `see_screen` and `find`, one with `operate`, `see_screen` and `find`.

| | |
| --- | --- |
| Date | 2026-12-05 |
| Model | alias `sonnet`, Claude Code CLI 2.1.337, same machine and day |
| Command | `pnpm --filter agent-benchmark bench --framework react-bridge-compare --task email-off --runs 3 --headless --out <abs path>/results/2026-12-05-email-off`, with the session environment unset as above |

### Medians of three runs

| Library | Tools | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Base UI | **our bridge, `run`** | **2** | **2.1k** | **8 s** | **21.9k** | **$0.017** | 3/3 |
| Base UI | our bridge, steps list | 3 | 1.3k | 10 s | 27.6k | $0.015 | 3/3 |

| Run | Library | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Base UI + bridge (run) | 2 | 1.7k | 8 s | 21.3k | $0.027 | yes |
| 1 | Base UI + bridge (steps) | 3 | 1.3k | 10 s | 27.7k | $0.015 | yes |
| 2 | Base UI + bridge (run) | 2 | 2.4k | 8 s | 22.0k | $0.014 | yes |
| 2 | Base UI + bridge (steps) | 3 | 1.3k | 10 s | 27.6k | $0.015 | yes |
| 3 | Base UI + bridge (run) | 3 | 2.1k | 10 s | 21.9k | $0.017 | yes |
| 3 | Base UI + bridge (steps) | 3 | 1.3k | 9 s | 27.6k | $0.015 | yes |

Through `run`, runs 1 and 2 are one script that reads the Email controls with `find("Email", { closed: true })`, toggles off each switch that reads on, presses Save and returns what it read, then `done`. Run 3 wrote the same read-and-toggle script but looked up the Save button by name in it instead of pressing it, and saved in a second `run`. Through the steps list every run is `find` (to read the switches), then one `operate` with the two toggles, an `expect` and the save, then `done`: the read can't sit in the same call as the act.

### Attempts discarded

All attempts were correct in every run; they are kept in `results/`. Between attempts only the `run` description changed (and a script's `find` with no words was allowed), from what the transcripts showed.

| Attempt | Task | Runs | `run` calls per run | What the transcripts showed | What changed |
| --- | --- | --- | --- | --- | --- |
| [`run-try1`](results/2026-12-05-run-try1/results.json) | settings | 3 | 2, 2, 2 | One script per run, as in the final rows. | Kept as a check; rerun after the description changed so the final rows use the final description. |
| [`email-off-try1`](results/2026-12-05-email-off-try1/results.json) | email-off | 3 | 4, 3, 2 | Two runs first returned what they read (one also called `find("", { closed: true })`, which then failed for having no words), then acted in a second script. | The description says to read and act in the same script, with a one-line example of a loop over `find`; in a script, `find` with no words returns every control. |
| [`email-off-try2`](results/2026-12-05-email-off-try2/results.json) | email-off | 3 | 2, 3, 2 | One run still read first and acted in a second script. | The rule moved into the description's second sentence: don't look first, even when what to do depends on the page. |
| [final](results/2026-12-05-email-off/results.json) | email-off | 3 | 2, 2, 3 | See above. | |

### Cost of this work

Row runs: $0.56 across the five sets (24 row runs). The harness's start-up check ran five times, about $0.08 each. About $0.96 in all, of the $3 limit.

### Under a strict content security policy

`pnpm --filter agent-benchmark e2e` builds the app in mode `agent-ui` and serves it with `vite preview` and the header `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'`. On the unchanged Base UI screen, `run` reads the Email switches, turns off the ones that are on and saves, with no content-security-policy violation; afterwards a string passed to `setTimeout` is refused (`script-src eval`), so the page really forbids eval (`e2e/plugin-build.spec.ts`).

## Validation, 2026-12-06

Two checks for task 18, with no product change: does the result hold when the task is worded differently, and how does a smaller model do. Every row ran on the workspace `packages/` as of task 12 plus 13–16 (nobody edited `packages/` during the runs; task 19 works on a copy until this task ends). Claude Code CLI 2.1.337, headless, width 480, the session environment unset as above, under the `bench` lock. Since this task, `bench.mjs` keeps the model ids the CLI reports (`models` in each run of `results.json`).

### Paraphrased tasks (Sonnet)

Three rewordings of the settings task, written before any run, each asking for the same end state, so `isCorrect` is the upstream one unchanged. Each file swaps only the task text in the upstream prompt (`harness/task-paraphrase-*.mjs`).

| `--task` | Wording |
| --- | --- |
| `settings` | The upstream task, unchanged. |
| `paraphrase-terse` | "project settings. Name: Atlas. Visibility: Internal. Priya Shah: admin. Tom Becker: remove (confirm). Email: Deploy failures on, Weekly digest off. Slack: unchanged. Save." |
| `paraphrase-chatty` | A friendly paragraph with the steps in reverse order: Email first, then Tom, Priya, visibility, the name, then save. |
| `paraphrase-renamed` | Other words than the screen's labels: "change its title", "let everyone in the organization see it, but not the public", "make Priya an administrator", "delete Tom (approve it if you are asked)", "the email alerts … the alert for failed deploys … the weekly summary", "apply the changes". |

Command, for each task: `pnpm --filter agent-benchmark bench --framework react-bridge-run --task <task> --runs 3 --headless --out <abs path>/results/2026-12-06-validation-<task>`. Model: every run reports `claude-sonnet-5-5`.

Medians of three runs (calls include `done`):

| Wording | Library | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| original (2026-12-05, 04b) | Base UI / Ark UI | 2 / 2 | 1.9k / 1.9k | 9 s / 9 s | 22.1k / 22.1k | $0.015 / $0.015 | 3/3, 3/3 |
| **original (today)** | Base UI / Ark UI | **4 / 3** | 5.0k / 6.9k | 15 s / 11 s | 36.1k / 35.9k | $0.033 / $0.028 | **3/3, 3/3** |
| **terse** | Base UI / Ark UI | **4 / 6** | 4.6k / 3.9k | 14 s / 21 s | 41.3k / 49.3k | $0.031 / $0.040 | **3/3, 3/3** |
| **chatty, other order** | Base UI / Ark UI | **3 / 3** | 6.9k / 2.4k | 12 s / 11 s | 36.1k / 31.4k | $0.028 / $0.019 | **3/3, 3/3** |
| **other names** | Base UI / Ark UI | **8 / 8** | 11.0k / 13.7k | 24 s / 26 s | 90.9k / 97.8k | $0.067 / $0.060 | **3/3, 3/3** |

Calls per run, Base UI / Ark UI: original 4, 3, 5 / 3, 3, 3; terse 4, 5, 3 / 5, 6, 6; chatty 4, 3, 3 / 3, 3, 3; other names 8, 7, 8 / 6, 8, 10.

What the transcripts show:

- **Correct in all 24 runs, in every wording.** Correctness holds across wordings.
- **The 2-call result no longer holds even for the original wording.** Every run of every wording starts with `see_screen`. On 2026-12-05 none did. Task 13 added the rule "on a screen you have not seen, when the task's words don't make the steps obvious, call see_screen once first" to the `run` and `see_screen` descriptions, and the model applies it here too. So the floor is now 3 calls (`see_screen`, `run`, `done`), and the original wording's median is 3 to 4. The remaining extra calls are the model choosing to return `find("", { closed: true })` to read values back and save in a second script, though the description says the answer is the check.
- **Terse** loses the word "Role": four of six first scripts wrote `choose("Priya Shah", "admin")`, which fails. The next script pressed the row's menu item (`press("Priya Shah > Admin")` or `"Priya Shah > Make admin"`) and went on.
- **Chatty** costs nothing over the original: the step order did not matter.
- **Other names** costs 4 to 5 calls more. The model guessed `choose("Visibility", "Organization")`, read the options from the error and chose Internal. It did not know which row control makes someone an administrator, so it opened Priya's row menu and read it (`see()`) before pressing "Make admin". It never planned the whole task from the words: it read first, then acted. The bridge's addressing does not map synonyms ("administrator", "email alerts", "title") to labels. The model did that mapping after reading the page.

So: it is not tuned to one prompt for correctness, but the 2-call figure is. With the current descriptions it is 3 calls at best. With labels the task doesn't use, it is reading plus acting, about 8 calls, still a third of the browser row's text read and tokens.

### A smaller model: Haiku

Command: `pnpm --filter agent-benchmark bench --framework react-base-ui-pair --model haiku --runs 3 --headless --out <abs path>/results/2026-12-06-validation-haiku`. `react-base-ui-pair` is the `Base UI` browser row beside `Base UI + bridge (run)`. The CLI resolved `haiku` to `claude-haiku-5-5` in every run and in the probe (`results/2026-12-06-validation-haiku/model-probe.json`).

| Model | Library | Tools | Tool calls | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sonnet (2026-12-05 baseline) | Base UI | browser | 17 | 41.0k | 28 s | 297.0k | $0.131 | 3/3 |
| Sonnet (today, original wording above) | Base UI | our bridge, `run` | 4 | 5.0k | 15 s | 36.1k | $0.033 | 3/3 |
| **Haiku** | Base UI | browser | **17** | **41.0k** | **47 s** | **313.4k** | **$0.009** | **3/3** |
| **Haiku** | Base UI | **our bridge, `run`** | **3** | **3.2k** | **18 s** | **35.7k** | **$0.002** | **3/3** |

Haiku runs, browser: 17, 17, 17 calls; bridge: 4, 3, 3. Haiku does this task with either tool set. With the bridge it uses a fifth of the calls, a thirteenth of the text and a ninth of the tokens. Costs are the CLI's `total_cost_usd`. Haiku's are low because most of its tokens are cache reads.

### Cost of this work

Agent-benchmark rows: $0.94 for the four Sonnet wordings (24 row runs), $0.03 for Haiku (6 row runs), plus the harness's start-up check five times and the Haiku probe ($0.005). For the whole task across the three benchmarks: see `specs/agent-ui/reports/18.md`.

Files: `results/2026-12-06-validation-settings/`, `-paraphrase-terse/`, `-paraphrase-chatty/`, `-paraphrase-renamed/`, `-haiku/`, each with `results.json` and every `calls.jsonl`.

## After task 20, 2026-12-06: "look first" only when needed

Task 18 found that task 13's sentence ("on a screen you have not seen … call see_screen once first") made every run start with `see_screen`, so this task took 3–4 calls instead of 2. Task 20 measured ways to remove that and kept one. Each arm ran on the workspace `packages/` with only `packages/bridge/src/tools.ts` changed. Each arm's `tools.ts` is saved in its results folder. Command, for each arm: `pnpm --filter agent-benchmark bench --framework react-bridge-run --runs 3 --headless --out <abs path>/results/2026-12-06-20-<arm>`, under the `bench` lock, with the session environment unset as above. Every run reports `claude-sonnet-5-5`.

Description length is the sum of the `run`, `see_screen`, `find` and `see_app` descriptions in characters. The live `run` description adds 525 characters to each.

| Arm | What the descriptions say | Length | Base UI calls (runs) | Ark UI calls (runs) | Correct |
| --- | --- | --- | --- | --- | --- |
| Before (task 13's wording; task 18 measured it) | look first when the words don't make the steps obvious | 5,027 | 4 (4, 3, 5) | 3 (3, 3, 3) | 6/6 |
| (a) look-first sentence removed | the pre-13 "write it straight from the words … don't look at the page first", plus 13's notes and failed-step lines | 4,712 | **2** (2, 2, 2) | **2** (2, 2, 2) | 6/6 |
| (b) a narrower look-first rule | (a) plus "when the task's words don't name a control the script must press … call see_screen once first". Dropped: the orchestrator ruled out case-specific rules | 4,885 | 2 (2, 2, 2) | 2 (2, 2, 3) | 6/6 |
| Facts only | every sentence that prescribes a strategy is cut: don't look first, check in the script, return only what is needed, no need to look again, spans screens, when to call `see_screen` and `see_app`, follow notes | 3,692 | 10 (8, 10, 10) | 8 (8, 6, 8) | 6/6 |
| Facts only + 2 facts | + "targets are found by the words a person reads, so the task's own words work as targets without looking first; a missing target fails with what is on screen", + "the answer shows whether each change held" | 3,965 | 6 (6, 7, 6) | 8 (3, 8, 9) | 6/6 |
| Facts only + 3 facts | + "a script reads, decides and acts in the same call; only its return value comes back" | 4,068 | 7 (6, 7, 7) | 8 (8, 8, 7) | 6/6 |
| **Kept: (a) with edge-case lines cut** | (a) minus the save-button example, the "when the task says to confirm" wording (now the fact `press("Confirm")` presses …), "follow them" on notes, and `see_app`'s when-to-use sentence | **4,303** | **2** (2, 2, 2) | **2** (2, 2, 2) | **6/6** |

Medians for the kept arm: Base UI 2 calls, 1.9k text, 9 s, 22.7k tokens, $0.015; Ark UI 2 calls, 1.9k, 10 s, 22.7k, $0.015. Every run is one `run` with the whole task, then `done`, as on 2026-12-05.

Terse wording, kept arm, one run (`--task paraphrase-terse --runs 1`, `results/2026-12-06-20-kept-terse/`): Base UI 4 calls, Ark UI 5, both correct (task 18: medians 4 and 6). It is the same loss as in task 18: `choose("Priya Shah", "admin")` fails because the word "Role" is missing, then `press("Priya Shah > Make admin")`. Nobody looked first.

What the facts-only runs show: none of them failed, but the agent worked in pieces. It filled the first two fields and returned `find("", { closed: true })` to read the page. Then it opened Priya's row menu and returned `see()`, pressed "Make admin" from the menu instead of `choose("Priya Shah > Role", "Admin")`, and saved in a separate call. Restoring the facts behind the cut sentences, stated as facts, brought the median down to 6–8 calls, not 2. The one-call result needs the plain instruction "write it straight from the words of the task and send it at once; don't look at the page first". This is the one-call principle in `decisions.md`.

Cost: $1.50 for the seven sets above (36 row runs), plus the harness's start-up check seven times (about $0.08 each).

Files: `results/2026-12-06-20-armA/`, `-armB/`, `-trimmed/`, `-trimmed2/`, `-trimmed3/`, `-kept/`, `-kept-terse/`, each with `results.json`, every `calls.jsonl` and the arm's `tools.ts`.

## Component names A/B, 2026-12-06

Task 28 ran the `run` rows on both arms: A is the code as it was, B added the app component behind each control to `see_screen`, `find` and script items. B was not kept. The full write-up is in [`../component-names/RESULTS.md`](../component-names/RESULTS.md).

Command: `node harness/bench.mjs --framework react-bridge-run --runs 3 --headless --model sonnet`, under the `bench` lock. Every run reports `claude-sonnet-5-5`; CLI 2.1.337.

| Row | Arm | Tool calls (each run) | Text read | Time | Tokens | Cost | Correct |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Base UI + bridge (run) | A | 2 (2, 2, 2) | 1.9k | 9 s | 22.7k | $0.015 | 3/3 |
| Base UI + bridge (run) | B | 2 (2, 2, 2) | 1.9k | 10 s | 22.8k | $0.015 | 3/3 |
| Ark UI + bridge (run) | A | 2 (2, 2, 2) | 1.9k | 10 s | 22.7k | $0.015 | 3/3 |
| Ark UI + bridge (run) | B | 2 (2, 2, 2) | 1.9k | 10 s | 22.8k | $0.016 | 3/3 |

Raw results: [`results/2026-12-06-28-A/`](results/2026-12-06-28-A/), [`results/2026-12-06-28-B/`](results/2026-12-06-28-B/). B changed nothing here: these screens have no instrumented components.
