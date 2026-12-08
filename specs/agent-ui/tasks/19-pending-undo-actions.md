# 19: Actions pending behind an Undo notice must not be lost

Model: opus. Depends on: 12. Read with: `README.md`, `_launch-notes.md`.

## Goal

A real interaction bug, found in task 12's final rerun (P1 run 1) and reproduced without a model: on react-admin (Posters Galore), "Reject" is undoable: it shows an Undo notice and saves only when the notice closes. A second Reject within about 4 s drops the first, and the bridge reported every step as "pressed". The user asked why it isn't fixed: fix it now, so a step that changes data is only reported done when the change really holds.

## Read

- `reports/12.md` "Found outside scope" (first item) and the replay `benchmarks/real-apps/results/2026-12-06-12-probe/posters-undo-new.json`.
- `packages/bridge/src/driver.ts` (press, settle), `runner.ts` (step results), and how steps report changes (`reports/14.md`).
- react-admin's undoable mutation and notification code in `$PROOF_APPS/react-admin` (read-only; grep `undoable`, `useNotify`, `Undo`), to know what the page shows while an action is pending.

## Where you work

Task 18 is running benchmarks on the workspace packages now. Make and test the change on a copy of `packages/` in your scratchpad (the runner takes a copy through `AGENT_UI_PLUGIN`, as 10b1 and 13 did). When 18 has finished (check with `hc ls --table` that no `valid-18` terminal is running, or ask the orchestrator with `hc send`), apply the change to the workspace `packages/` and run the suites there.

## Owned paths

- `packages/bridge/**`, `packages/types/**` (on the copy, then the workspace)
- `benchmarks/real-apps/**` (the rerun and its results)

## Do

1. Detect a pending undoable action from what the page publishes, not from react-admin internals: after a consequential press, a notice or alert (`role="alert"`, `role="status"`, a snackbar or toast region) that offers an "Undo" button means the change is pending. Make it general (MUI Snackbar, react-hot-toast, sonner and similar all publish this way).
2. Then: before the next consequential step in the same call, wait until that notice closes (bounded, for example 10 s); if the call ends first, wait for it before returning, or report the step as "pending: can still be undone" if the wait would run past the bound. Never press the Undo button.
3. Browser tests on a fixture with an undoable action that commits when the notice closes and drops the first when a second comes early: two presses in one script both save; the step results say so.
4. Replay `posters-undo-new.json` (no model) on Posters Galore with the fix: both rejects saved.
5. After applying to the workspace: all suites green, then rerun P1 three times with our tools under the `bench` lock (spending limit $1), and add the result to `benchmarks/real-apps/RESULTS.md` under "After task 19". Clones clean.

## Out of scope

- Other changes. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
```

## Done when

- The fixture test and the no-model replay pass; P1 rerun recorded; all suites green.
- Report written per `_launch-notes.md`, last line `TASK 19 COMPLETE` or `TASK 19 BLOCKED: <reason>`.
