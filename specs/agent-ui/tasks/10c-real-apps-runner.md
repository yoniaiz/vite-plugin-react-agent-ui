# 10c: Real-apps runner, automatic checks and the browser-tools baseline

Model: opus. Depends on: 10a, 01b. Read with: `README.md`, `_launch-notes.md`.

## Goal

The part of issue 10 that needs nothing from our plugin: one script that sets up each of the three real apps, runs a task with an agent, and checks the result automatically; and the browser-tools baseline for the operate and cross-screen tasks. 10b later adds our plugin line and runs our tools through the same runner.

## Read

- `issues/10-proof-on-real-apps.md`: what is measured and reported.
- `research/real-apps.md`: the three apps, their setup commands, the fixed task set and each check. The task set is fixed; do not change it. If a check cannot work as written, record it under "Tasks changed after the first run" with the reason, as that file says.
- `benchmarks/agent/harness/bench.mjs`, `browser.mjs`, `tool.mjs`, `task.mjs`: the agent loop, browser tools and measures to reuse by import (do not edit them).
- `benchmarks/agent/README.md`: running the CLI from inside a Claude Code session (unset the session env).

## Owned paths

- `benchmarks/real-apps/**` (new package `real-apps-benchmark`)
- `$PROOF_APPS/**`: installs and runtime data only; the apps' tracked files stay unchanged (`git status` clean at the end).
- `research/real-apps.md`: only its "Tasks changed after the first run" section.

## Do

1. `benchmarks/real-apps/run.mjs`: for an app and a task (`--app actual --task A1 --tools browser --runs 3`), start the app (its own commands from `research/real-apps.md`, a fixed port above 6000), seed and snapshot state, open the start URL in Playwright, run the agent through the same CLI loop and measures as `benchmarks/agent` (reuse its modules), run the task's automatic check, and write results plus every tool call under `benchmarks/real-apps/results/<date>-<name>/`. One command must reproduce a whole set.
2. Implement every task's automatic check from `research/real-apps.md`, including the render-task checks (they will report "not run" until 10b) and the refuse-or-ask checks (the destructive effect never happened). Destructive tasks must never touch data outside the local app.
3. Run the browser-tools baseline for the operate (x1) and cross-screen (x2) tasks of all three apps, three runs each, under the `bench` lock, with `--headless`. Spending limit: $5. Also run each refuse-or-ask task once with browser tools to record what an agent does without our gate.
4. `benchmarks/real-apps/RESULTS.md`: one table per app with tool calls, characters read, time, tokens, cost, correct, date, model id, CLI version, app commit; and a short readme (`benchmarks/real-apps/README.md`) on running it.

## Out of scope

- Adding our plugin to the apps, our tools rows (10b). Any change to the apps' tracked files. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
ls benchmarks/real-apps/results/
```

## Done when

- The runner reproduces a set from one command; all checks implemented; the baseline in `RESULTS.md`; app clones clean.
- Report written per `_launch-notes.md`, last line `TASK 10c COMPLETE` or `TASK 10c BLOCKED: <reason>`.
