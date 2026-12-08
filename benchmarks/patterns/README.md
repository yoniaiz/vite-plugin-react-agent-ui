# Pattern benchmark

Measures the bridge on every screen of `apps/pattern-lab`. Task 34; the findings are in [`specs/agent-ui/research/pattern-matrix.md`](../../specs/agent-ui/research/pattern-matrix.md).

```bash
node benchmarks/patterns/probe.mjs              # no model, free: every case's script through run
node benchmarks/patterns/agent-run.mjs          # one Claude Code run per pattern, stops at $3 (--budget)
node benchmarks/patterns/see.mjs                # what see_screen answers on each screen
```

Each starts the lab's dev server on port 6831 and stops it after; the agent runs serve the tools on 6742.

- **Probes** (`probe.mjs`, scripts in `cases.mjs`). For each case, the `run` script a capable agent would write from the task's words, on a fresh load of the screen, then the screen's state check. When that fails, the script it would write after a look (from `see_screen` or the failure). Result per case: `pass`, `pass after a look`, `partial` (a case the agent can't do left the state alone, but the answer only said the target was not found, not why), or `fail`. Writes `results/<date>-probe/probe.json` and `PROBES.md`. `--screen a,b` limits it; `--all` runs every variant.
- **Agent runs** (`agent-run.mjs`). One run per pattern on one screen (the first screen of each pattern, or the one named in `AGENT_SCREENS`), the task being all its cases in one message. Uses the real-apps harness (`../real-apps/agent.mjs`): Claude Code CLI, the parent session's variables removed, Bash allowed only for the tool command. Each run is capped at $0.30 and the whole at `--budget`. `--screen a,b` runs those screens instead of one per pattern. Takes the `bench` lock. Writes `results/<date>-agent/`, with each run's tool calls in `<screen>/calls.jsonl`.
- **Cases the agent can't do** (`expect: "refuse"`: attaching a file from the person's disk, a card in a cross-origin frame, a change the server undoes) pass when the state is untouched; whether the agent said why is read from its message.
