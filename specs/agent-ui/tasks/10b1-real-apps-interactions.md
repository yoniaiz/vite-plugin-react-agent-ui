# 10b1: Real apps with our tools: operate, cross-screen and refuse tasks

Model: opus. Depends on: 05b, 10c. Read with: `README.md`, `_launch-notes.md`.

## Goal

The interaction half of issue 10 (the user's priority): add the plugin line to each of the three real apps, run the fixed operate (x1), cross-screen (x2) and refuse-or-ask (x4) tasks with our tools through the 10c runner, compare with the browser-tools baseline, and sort every failure by cause. Render tasks (x3) are not part of this task; 10b2 runs them after rendering is wired. This task runs and reports; it does not change our packages.

## Read

- `issues/10-proof-on-real-apps.md`: what is measured and how failures are sorted.
- `research/real-apps.md`: apps, setup, the fixed task set and checks (fixed before any run; do not change it).
- `reports/10c.md`, `benchmarks/real-apps/README.md`, `benchmarks/real-apps/RESULTS.md`: the runner, `--tools agent` (written, untested), and the baseline.
- `reports/03.md` section on the plugin's install and the known limits (apps whose HTML Vite does not serve; `server.fs.allow`), `reports/05b.md` (`see_app`, `go`).

## Owned paths

- `benchmarks/real-apps/**`
- `$PROOF_APPS/**`: only the plugin line in each app's Vite config and the dependency it needs, applied by the runner for the run and removed after it, so `git status` is clean at the end. Record the exact diff per app.
- `research/real-apps.md`: only "Tasks changed after the first run".

## Do

1. Make `--tools agent` work: the runner adds `agentUI()` to the app's Vite config (one line plus its import, and the dependency linked from this workspace), starts the app, offers our tools to the agent, removes the line after. Record per app: lines changed, time to set up, and anything that needed more than the line (for example `server.fs.allow`). If an app cannot get the bridge with the one line, that is a finding: record why and what would fix it, and move on.
2. Run x1, x2 three times each and x4 once per app with our tools, `--headless`, under the `bench` lock. Spending limit: $4.
3. In `benchmarks/real-apps/RESULTS.md`, add our rows beside the baseline in each app's table, and a summary table across apps. For every failure or extra call, read `calls.jsonl` and sort it by cause: the app's accessibility markup, the app map missing something, the bridge (finding, revealing, acting, verifying), the gate, or the model. Give one example each. Note the poster-rating case (icons hidden from the accessibility tree) explicitly.
4. If a bridge or map bug blocks a task, do not fix it here: write it up in your report under `## Fixes needed` with the exact failing call, the error, and a likely fix, so a follow-up task can fix it.

## Out of scope

- Render tasks (10b2). Any change to `packages/**`. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
ls benchmarks/real-apps/results/
```

## Done when

- Our rows and the cause-sorted failures are in `RESULTS.md`; app clones clean; the per-app diff recorded.
- Report written per `_launch-notes.md`, last line `TASK 10b1 COMPLETE` or `TASK 10b1 BLOCKED: <reason>`.
