# 22: Cap the first "see the app" answer on large apps

Model: opus. Depends on: 21. Read with: `README.md`, `_launch-notes.md`.

## Goal

Task 21's size test found that `see_app`'s first answer has no cap: on a synthetic app map with 300 screens it is 65,616 characters, and the test only locks today's size in (+10%). The user asked from the start that answers never blow up the agent's context. Make the first answer small on any app, with search and detail for the rest, and make the test guard a real budget.

## Read

- `reports/21.md`, `packages/bridge/test/specs/sizes.spec.ts`, `packages/bridge/src/app.ts` (the overview, search and detail answers; lines that list every screen, also in the "no such screen" error).
- `research/optimization-ideas.md`: the row "Cap the first see the app answer and group screens by section on large apps".
- `benchmarks/cross-screen/RESULTS.md` and the latest cross-screen rows in `benchmarks/real-apps/RESULTS.md` (the tasks that use `see_app`).

## Owned paths

- `packages/bridge/**`, `packages/types/**`

## Do

1. First answer: on small apps (the demo, the three real apps) keep listing every screen if it fits; on large apps group screens by section or path prefix ("Settings: 12 screens") under a budget of 8,000 characters, and say how to get the rest (search by words, or detail for one section or screen). Same budget idea for the "no such screen" error: list the closest screens, not all.
2. Search and detail stay as they are.
3. `sizes.spec.ts`: replace the "today + 10%" budget with 8,000 characters for the 300-screen map, and add a check that search on that map still finds a screen deep in a section.
4. No model runs. All suites green, including `pnpm --filter cross-screen-benchmark e2e` and `pnpm --filter agent-benchmark e2e`. Say whether the answers on the demo and the three real apps changed at all (they should not, if they fit).

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter cross-screen-benchmark e2e && pnpm --filter agent-benchmark e2e && pnpm --filter demo e2e
```

## Done when

- The 300-screen first answer is under 8,000 characters and the test guards it; small apps unchanged; suites green.
- Report written per `_launch-notes.md`, last line `TASK 22 COMPLETE` or `TASK 22 BLOCKED: <reason>`.
