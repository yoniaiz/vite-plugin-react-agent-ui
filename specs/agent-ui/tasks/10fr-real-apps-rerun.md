# 10f-r: Rerun the real-app interaction tasks after the fixes

Model: opus. Depends on: 10f-a, 10f-b, 08b. Read with: `README.md`, `_launch-notes.md`.

## Goal

Show what the fixes achieved on the apps we did not write. First two small bridge changes, then the same fixed operate (x1), cross-screen (x2), refuse-or-ask (x4) tasks as 10b1, with our tools, on all three apps, beside 10b1's numbers and the browser-tools baseline. The user's priority is app interactions; this is the number that matters most.

## Read

- `reports/10b1.md` (what failed and why), `reports/10f-a.md`, `reports/10fb.md`, `reports/08b.md`, `research/agent-readiness.md`.
- `benchmarks/real-apps/README.md`, `RESULTS.md`; `research/real-apps.md` (task set fixed; do not change it).
- In `packages/bridge/src/`: the files that read the current screen (grep `location.pathname`), and the inferred-name code 10f-a added (its report names it).

## Owned paths

- `packages/bridge/**`, `packages/types/**` (only the two changes below)
- `benchmarks/real-apps/**`; the plugin line in the proof apps (added and removed per run); `research/real-apps.md` only its "Tasks changed after the first run".

## Do

1. Hash routes: where the bridge reads the current screen (`appPath`, `currentScreens`), read `location.hash` when the map's base starts with `#` (10f-b's note), so `go()` on Posters Galore reports where it went. Browser test.
2. Naming from the code layer: when 10f-a's visible-text inference finds no name for a control, use the live layer (08b): the nearest app component that rendered the element and its props (`label`, `placeholder`, `name`, `field`, `source`, `title`), and mark it `nameFrom: "component props"`. Browser test on a fixture. This is the user's idea; keep it a fallback after accessibility and visible text.
3. When items 1 and 2 pass their tests, freeze a copy of `packages/` the way 10b1 did (its report says how; the runner takes it through `AGENT_UI_PLUGIN`), record when, then send `hc send <orchestrator> "10f-r frozen"` (the orchestrator then starts tasks that edit `packages/`). Rerun x1, x2 three times each and x4 once per app on that copy, with our tools, `--headless`, under the `bench` lock. Spending limit $4. Include P1 (poster rating, icons hidden from the accessibility tree) and say whether the code-layer naming reached it.
4. Update `benchmarks/real-apps/RESULTS.md`: per app, rows for browser tools, 10b1 (before fixes) and now, plus a summary across apps; every failure or extra call sorted by cause (app accessibility markup, map, bridge, gate, model, or "agent did not know the app's flow"), with one example each. The last cause decides task 13 (developer notes), so be specific when you use it.

## Out of scope

- Render tasks (10b2). Developer notes (13). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
```

## Done when

- Both changes tested; all reruns recorded with causes; clones clean.
- Report written per `_launch-notes.md`, last line `TASK 10f-r COMPLETE` or `TASK 10f-r BLOCKED: <reason>`.
