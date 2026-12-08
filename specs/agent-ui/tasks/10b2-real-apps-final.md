# 10b2: Real apps: render tasks and the final run of the whole task set

Model: opus. Depends on: 14 (and everything before it). Read with: `README.md`, `_launch-notes.md`.

## Goal

Finish issue 10. Run the render tasks (A3, S3, P3) for the first time, and run the whole fixed task set once more on the finished code, so every number the final report quotes comes from the same bridge (13 found that 10f-r's Actual rows ran a stale bundle; 13 and 14 changed the bridge since). Then write the final real-apps report the issue asks for.

## Read

- `issues/10-proof-on-real-apps.md`: what the report must contain (acceptance criteria).
- `research/real-apps.md` (the fixed task set and checks; do not change it), `benchmarks/real-apps/README.md` and `RESULTS.md`.
- `reports/10f-r.md`, `reports/13.md`, `reports/14.md` (what changed and the stale-bundle note), `reports/07.md` and `reports/08b.md` (how rendering and live data work through `run`).

## Owned paths

- `benchmarks/real-apps/**`; the plugin line in the proof apps (added and removed per run); `research/real-apps.md` only its "Tasks changed after the first run".
- Nobody edits `packages/` during this task, so run on the workspace packages. The runner's bundle check (13) must pass for every app.

## Do

1. Render tasks A3, S3, P3, three runs each with our tools, with their automatic checks (appeared, follows the data, triggers the app's action). Sort every failure by cause.
2. Final run of x1, x2 (three runs each) and x4 (once) on all three apps with our tools, on the finished code. Do not rerun the browser-tools baseline; it does not depend on our code.
3. `--headless`, under the `bench` lock. Spending limit: $6.
4. Final report in `benchmarks/real-apps/RESULTS.md` (a new top section "Final results, 2026-12-06"): one table per app and one summary table, each row with date, model id, CLI version, app commit; lines changed per app (the plugin line); time to set up; for operate tasks the browser baseline beside ours; every failure sorted by cause with an example; total model cost of all real-app work so far; and a plain list of which product claims held on these apps and which did not. Earlier sections stay as history, clearly labelled.
5. Say whether the comparison with a competitor's setup effort (registering one app's components in a competitor) was done; it was not, so say so, as the issue asks.

## Out of scope

- Any change to `packages/`. If a bug blocks a task, write it under `## Fixes needed` with the failing call. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
grep -n "Final results, 2026-12-06" benchmarks/real-apps/RESULTS.md
```

## Done when

- Every acceptance criterion of issue 10 is met by the final section; clones clean.
- Report written per `_launch-notes.md`, last line `TASK 10b2 COMPLETE` or `TASK 10b2 BLOCKED: <reason>`.
