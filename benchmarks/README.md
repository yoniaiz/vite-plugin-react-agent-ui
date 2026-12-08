# Benchmarks

| Folder | What it measures |
| --- | --- |
| [`agent`](agent/README.md) | UI SDK's agent benchmark (React rows), with our bridge's rows beside the baseline. |
| [`cross-screen`](cross-screen/RESULTS.md) | One task across two screens of the demo app, neither opened yet. |
| [`real-apps`](real-apps/README.md) | The fixed task set on Actual Budget, shadcn-admin and Posters Galore. |
| [`patterns`](patterns/README.md) | Every screen of `apps/pattern-lab`: advanced UI patterns (selects, tables, dates, menus, drag and drop, frames and more), with probes and one agent run per pattern (task 34). |
| [`component-names`](component-names/RESULTS.md) | Three tasks on a fixture invoice editor where look-alike controls sit in different components (task 28's A/B). |

## Agent regression check

```sh
pnpm bench:check
```

Size tests catch answers that grow (`packages/bridge/test/specs/sizes.spec.ts`). Only a run with a model catches an agent that starts taking more calls, as after task 13, when a description change moved UI SDK's task from 2 calls to 3-4. This check runs four tasks once with Sonnet, through our tools:

| Run | Fails when | Limit from |
| --- | --- | --- |
| UI SDK benchmark, Base UI through `run` | incorrect, or more than 3 calls | task 20: 2 calls in every run |
| UI SDK benchmark, Ark UI through `run` | incorrect, or more than 3 calls | task 20: 2 calls in every run |
| Cross-screen task through the plugin | incorrect, or more than 4 calls | 2026-12-05: 3, 3, 2 calls |
| A1 on Actual Budget | incorrect, or more than 8 calls | task 20: 6, 6, 4 calls |

Calls count `done`, as in the harnesses. It prints one line per run and the cost of the check, start-up checks included, and exits with 1 if any run fails. Everything lands in `benchmarks/results/check-<time>/`: `check.json` and each harness's own results and tool calls.

**Run it** after any change to a tool description or to what the bridge returns, and before a release. One failed run is a signal, not proof: rerun that task with `--runs 3` in its own harness before deciding.

**Cost.** About $0.35, of which about $0.25 is the three harnesses' start-up checks. The real-apps run stops at $0.30.

**Needs** what the three harnesses need: the Claude Code CLI signed in, Chromium for Playwright, the proof apps cloned into the folder `PROOF_APPS` names (default `../agent-ui-proof-apps`, next to the repository; see [`real-apps/README.md`](real-apps/README.md)), and free ports 5410+, 5450+, 5600-5621, 6733 and 6740. It removes a parent Claude Code session's variables from the agents' environment itself. Agents working in this repository take the `bench` lock first ([`specs/agent-ui/_launch-notes.md`](../specs/agent-ui/_launch-notes.md)).
