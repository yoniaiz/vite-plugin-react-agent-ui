# 23: Final run of every benchmark on the final phase 1 code

Model: opus. Depends on: 22. Read with: `README.md`, `_launch-notes.md`.

## Goal

The phase 1 summary must quote numbers from one run on one version of the code. Earlier numbers mix full sets with targeted reruns made between fixes (tasks 19, 20, 22 changed the bridge after the last full set). Run every benchmark once more on the code as it is now, change nothing in it, and record the results in one place.

## Read

- `benchmarks/README.md` and `benchmarks/check.mjs` (how each harness is started, ports, the session-env handling), `benchmarks/agent/README.md`, `benchmarks/real-apps/README.md`.
- `research/real-apps.md` (fixed task set; do not change it).

## Owned paths

- `benchmarks/**` results and `RESULTS.md` sections only. No change to `packages/`, `apps/`, any harness logic or task, or the proof apps (the plugin line is added and removed by the runner).

## Do

1. Record the code version first: a list of files under `packages/*/src` with their sizes and a combined hash (for example `find packages/*/src -type f | sort | xargs shasum | shasum`), so the run can be tied to the code.
2. Under the `bench` lock, `--headless`, model `sonnet`, three runs each:
   - UI SDK benchmark: the Base UI and Ark UI bridge rows through `run` (the framework key `check.mjs` uses), original task.
   - Cross-screen benchmark: our tools row.
   - Real apps: all six operate and cross-screen tasks with our tools (`--task operate,cross --tools agent --runs 3`), and the three refuse tasks once (`--task refuse --tools agent --runs 1`).
   Browser-tools baselines are not rerun (they don't depend on our code); quote them from their existing sections.
3. Spending limit $3. If a run fails for an environment reason (port, start-up), rerun that run and record it; if it fails on the task, record it as a failure with its cause.
4. Add a section "Phase 1 final run, 2026-12-06 (code hash …)" at the top of each `RESULTS.md` you touch, and one combined table in your report: every row with correct, median calls, text read, time, tokens, cost, beside the browser baseline where there is one.

## Verify

```bash
cd <repo>
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
grep -rn "Phase 1 final run" benchmarks/*/RESULTS.md
```

## Done when

- Every row above run three times (refuse once) on the recorded code hash; results recorded; clones clean.
- Report written per `_launch-notes.md`, last line `TASK 23 COMPLETE` or `TASK 23 BLOCKED: <reason>`.
