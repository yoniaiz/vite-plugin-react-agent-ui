# 43: Final measuring run on the release code

Model: opus. Depends on: 27's "code frozen" signal. Read with: `README.md`, `_launch-notes.md`.

## Goal

Every number the README and the summary quote must come from one run on the release code. Task 27 froze the code and gave its hash (in your launch message). Run every benchmark once on that code, change nothing, and record the results in one place. The user wants this finished fast: run things in a sensible order, no reruns except for environment failures.

## Read

- `specs/agent-ui/tasks/23-final-run.md` and `reports/23.md` (the last final run: commands, how it was recorded), `benchmarks/README.md`, `benchmarks/agent/README.md`, `benchmarks/real-apps/README.md`, `benchmarks/patterns/README.md`, `reports/41.md` (the OpenRouter flows; `NODE_OPTIONS=--use-system-ca` on this network), `research/real-apps.md` (fixed task set).

## Owned paths

- `benchmarks/**` results and `RESULTS.md` sections, `benchmarks/patterns/**` results, `research/pattern-matrix.md` (a "Release" column), `reports/43.md`. No change to `packages/`, `apps/`, harness logic, tasks, or the proof apps (the runner adds and removes the plugin line). Task 27 is editing docs at the same time; don't touch the root `README.md` or `phase-1-summary.md`.

## Do

1. Check the code hash matches the one in your launch message before and after the run (`find packages/*/src -type f | sort | xargs shasum | shasum`). If it changes, stop and report.
2. Under the `bench` lock, `--headless`, model `sonnet` for the Claude Code CLI harnesses:
   - UI SDK benchmark: Base UI and Ark UI `run` rows, three runs each.
   - Cross-screen: our tools, three runs.
   - Real apps: all six operate and cross-screen tasks with our tools, three runs each; the three refuse tasks once.
   - Pattern lab: all probes (free); one agent run per pattern.
   - Adapters: the seven OpenRouter flows once (`packages/connect` real-model suite, the key read from `.env` only, never printed).
   Browser-tools baselines are not rerun.
3. Spending limit: $5 in total. Environment failures (port, start-up) may be rerun once and recorded; task failures are recorded as they are, with their cause.
4. A section "Release run, <date> (code hash …)" at the top of each `RESULTS.md` you touch, a "Release" column in `research/pattern-matrix.md`, and in `reports/43.md` one combined table of every row (correct, median calls, text read, time, tokens, cost) beside the browser baseline where there is one, plus the lab summary (pass, after a look, partial, fail) and the adapter flows.
5. When done, `hc send <orchestrator> "43 done"` and finish.

## Done when

- Every row run on the frozen hash; results recorded; clones clean; no key outside `.env`.
- Report written per `_launch-notes.md`, last line `TASK 43 COMPLETE` or `TASK 43 BLOCKED: <reason>`.
