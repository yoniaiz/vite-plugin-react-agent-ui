# 14: Keep "see the screen" small, report new rows, fix the plugin test flake

Model: opus. Depends on: 13. Read with: `README.md`, `_launch-notes.md`.

## Goal

Three fixes found by 13, before the last measurements (10b2, 12) so they don't inherit the costs. (1) `see_screen` must stay a small first answer: on Actual its `data` and `actions` sections are about 105k of 109k characters, and 13's "look once first" rule now pays that on every new screen. The user asked earlier that answers never blow up the agent's context. (2) New rows on div-based grids are not reported, so agents spend calls looking for the row they just saved. (3) The plugin's Playwright suite fails one test on its first run after package changes (seen three times; passes on rerun).

## Read

- `reports/13.md` "Follow-ups" 1-3, and `research/flow-knowledge.md` on the see-first cost.
- `reports/08b.md` (how `data` and `actions` reach `see_screen`), `packages/bridge/src/screen.ts`, and the live-data parts of the bridge it names.
- `benchmarks/real-apps/results/2026-12-06-13-armA*/` one Actual `calls.jsonl`, to see the actual `see_screen` answer.
- For the flake: `packages/vite-plugin/playwright.config.ts` and the specs; run the suite cold (after touching a package file) to reproduce.

## Owned paths

- `packages/bridge/**`, `packages/live/**`, `packages/types/**`, `packages/vite-plugin/**` (the flake only)

## Do

1. `see_screen` size: cap `data` and `actions` the way the rest of the answer is capped. Show the most relevant few (on this screen, near the visible controls, most used), each as name plus shape, with a count of what was left out and how to ask for more (`find`, or a `data(words)` / `actions(words)` call in `run`). Target: the first `see_screen` on every real-app task screen and on the demo under 8k characters; state the before and after sizes for each.
2. New rows: after a step that adds a row to a table or a div-based grid, the result says what appeared (the row's text and its controls), as it already does for dialogs and sections. Browser test on the Actual-like fixture.
3. `see()` in scripts returns an array, as `find` does (13's follow-up 3).
4. The flake: reproduce it, find the cause (likely the cold pre-bundle of the runtime inside a test's timeout), fix the cause, not only the timeout if a real fix exists; run the suite cold three times in a row green.
5. No model runs. Keep every suite green; re-run the demo and benchmark e2e.

## Out of scope

- Real-app reruns (10b2 does them next with this in). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/live test:browser
touch packages/bridge/src/index.ts && pnpm --filter @agent-ui/vite-plugin test   # cold, three times
pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e
```

## Done when

- All four items done; sizes before and after stated; the plugin suite green three cold runs in a row.
- Report written per `_launch-notes.md`, last line `TASK 14 COMPLETE` or `TASK 14 BLOCKED: <reason>`.
