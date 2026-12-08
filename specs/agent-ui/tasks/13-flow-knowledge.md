# 13: Teaching the agent the app's flows: four variants, measured

Model: opus. Depends on: 10f-r. Read with: `README.md`, `_launch-notes.md`.

## Goal

10f-r found the remaining gap: on flows the task's words don't reveal (Actual's add transaction: press "Add New", fill an inline row, press the row's "Add"; dates as MM/DD/YYYY) the agent plans blind, guesses, fails and retries, so A1 is 1/3 at 19 calls where browser tools get 3/3 at 15. Test four ways to close it, from least to most developer work, and keep what helps. The user approved this on 2026-12-06 ("lets try and see if it makes it better") and wants the result as out of the box as possible.

## Read

- `reports/10f-r.md` (A1's failures: the "Payee field" bug and the flow), `benchmarks/real-apps/RESULTS.md` (A1, A2, S1, P1 rows), `research/real-apps.md` (task set fixed; do not change it).
- `README.md` board row 13 (the user's developer-notes idea) and the `run` / `see_screen` descriptions in `packages/bridge/src/tools.ts`.
- Actual's own end-to-end tests, read-only: `$PROOF_APPS/actual/packages/desktop-client/e2e/` (about 40 Playwright files and page models; `transactions*.test.ts`, `page-models/`).

## Where you work

Task 09 is editing `packages/bridge`, `packages/vite-plugin` and others now. Do not edit the workspace `packages/`. Copy `packages/` to your scratchpad (as 10b1 and 10f-r did; the runner takes a copy through `AGENT_UI_PLUGIN`), make and measure every change there. At the end write the kept changes as one patch file, `specs/agent-ui/handoffs/13.patch` (paths relative to the repository root), and stop; the orchestrator tells you when to apply it to the workspace after 09 finishes. Owned paths in the workspace: `benchmarks/real-apps/**` (results and any runner change), `specs/agent-ui/handoffs/13.patch`, `research/flow-knowledge.md` (new).

## Do

1. Fix the A1 bridge bug first in the copy ("Payee field" as a target never opens the cell), with a browser test.
2. Variant A, tool behaviour, no new data: (a) the `run` description says to call `see_screen` once first on a screen the agent has not seen when the task's words don't make the steps obvious; (b) a failed step's error includes what is on screen at that point near the target (the row or dialog that appeared, its fields and their current values, for example existing dates showing their format).
3. Variant B, learned from the app's own tests, no developer work: the code reader reads the project's e2e and component tests (Playwright, Cypress, Testing Library: `getByRole`, `getByLabel`, `click`, `fill`, page-object methods) and turns each into a short flow per screen ("add a transaction: press Add New, fill Date, Payee, …, press Add"), with the test file as the source. `see_screen` and `see_app` answers carry the flows for the current or searched screen, marked as learned from tests. Say what it cannot read.
4. Variant C, developer notes (the user's idea): `aria-description` returned with controls, and an optional `data-agent-note` on any element, inherited by what is inside it, returned for where a step lands. For the measurement, add one note to Actual's transaction screen through the runner only (inject the attribute at run time, never edit the app's files), written the way a developer would: one or two sentences.
5. Measure A1 three runs per arm: baseline (10f-r), A, A+B, A+C, under the `bench` lock, `--headless`, on your copy. Then rerun A2, S1, S2, P1 and P2 once each with the best arm to check nothing got worse. Spending limit: $5.
6. `research/flow-knowledge.md`: the arms, numbers (correct, calls, tokens, cost), what each variant found on all three apps (how many flows variant B learned from each app's tests; shadcn-admin and Posters Galore have few or none, say so), and a recommendation: which to keep, and whether developer notes are still needed when B works.

## Out of scope

- Editing the workspace `packages/` directly. Render tasks. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
test -f specs/agent-ui/handoffs/13.patch && head -20 specs/agent-ui/handoffs/13.patch
```

## Done when

- All arms measured and written up; the patch holds only the kept changes, with their tests; clones clean.
- Report written per `_launch-notes.md`, last line `TASK 13 COMPLETE` or `TASK 13 BLOCKED: <reason>`.
