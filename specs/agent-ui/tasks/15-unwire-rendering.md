# 15: Unwire rendering for phase 1, keep the code, write the phase 2 plan

Model: opus. Depends on: 10b2. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user decided on 2026-12-06: phase 1 is about being the best at interactions (operating and navigating an app). Rendering is removed from the product path now, with no flag, and planned for later: "lets just remove the integration right now with note dont delete the code. i dont want flag right now lets just remove this path and have a future planning to add it." After this task, an app with the plugin line gets only the interaction tools, and the rendering code sits in the repository, unused, with a plan for wiring it back.

## Read

- `README.md` board (rows 06b, 07a, 07r, 07, 08b, 09, 10b2) and the reports they link, only the parts that say where rendering is wired in (plugin transforms and virtual modules, `run` abilities, tools, adapters, demo).
- `packages/vite-plugin/src/` (all), `packages/bridge/src/index.ts`, `tools.ts`, `script.ts`, the gate file, `packages/connect/src/` (event parts), `apps/demo/src/screens/Dashboard.tsx` and `SupportChat.tsx`.
- `reports/10b2.md` "Fixes needed" and "Needs the user's decision": the starting point for phase 2.

## Owned paths

All workspace paths, but only to unwire: `packages/vite-plugin/**`, `packages/bridge/**`, `packages/types/**`, `packages/connect/**`, `packages/live/**` (only if it holds render-only wiring), `apps/demo/**` (only the two marked divs and the chat template change), `apps/demo/e2e/**`, `benchmarks/**/e2e/**`, `skills/agent-ui/**`, `specs/agent-ui/decisions.md`, `specs/agent-ui/README.md`, `specs/agent-ui/phase-2-rendering.md` (new).

## Do

1. Do not delete rendering code. `packages/render`, `packages/markup`, the box's component support, and the code reader's vocabulary and design-facts code stay as they are. Remove only the wiring: nothing in the plugin, bridge or adapters imports or loads them in phase 1.
2. Plugin: no render mount transform, no component-table or vocabulary virtual modules, no marked-div surface transform, no design chunk, no keep/in-place code paths. Keep: bridge injection, app map, live layer, readiness report, discovery pointer.
3. Bridge tools the agent sees: `run`, `see_screen`, `find`, `see_app` (and `operate` as before). Remove `see_design` and `wait_event`, the `render`/`replace`/`remove` abilities in `run`, surfaces in `see_screen`, and every sentence about rendering in tool descriptions. Extra-power switches that exist only for rendered views leave the gate's wiring. Reading live data and calling app actions from scripts stay (they serve interactions).
4. Adapters (`packages/connect`): drop the event channel for rendered UI; adapters pass the remaining tools through. Update the skill if it mentions rendering.
5. Demo: remove the two marked divs and restore the chat message's text to its original form, so the demo has no agent-specific markup again.
6. Tests: tests that exercise rendering integration are not deleted. Move them under a clearly named folder or mark them so the default runs skip them (for example `testIgnore` for `agent-render*`, `agent-surfaces*` and the view parts of `agent-live*`), with a one-line note pointing to `phase-2-rendering.md`. The packages' own unit and browser tests (`packages/render`, `packages/markup`) keep running as they are. Update tool-list expectations in benchmark and plugin e2e.
7. `specs/agent-ui/phase-2-rendering.md`: what exists (packages, what each does, their tests), how it was wired (with the commits-free equivalent: files and the functions that were connected), the 10b2 findings and "Fixes needed" for rendering, the panel-overlay problem, and the steps to wire it back. Mark issues 06 (the tool), 07, 08 (rendered-view parts) and 09 as phase 2 on the board, and add one entry to `decisions.md` (under the `decisions` lock) with the user's words.
8. Check that the interaction numbers didn't change: no model runs; the demo and benchmark e2e, bridge, plugin, live and connect suites green; `see_screen` and tool-list sizes before and after (fewer tokens per prompt is expected; state it).

## Out of scope

- Any change to how interactions work. Deleting files of rendering code. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/vite-plugin test
pnpm --filter @agent-ui/live test:browser
pnpm --filter @agent-ui/render test:browser
pnpm --filter @agent-ui/connect test:browser
pnpm --filter demo build && pnpm --filter demo e2e
pnpm --filter agent-benchmark e2e
grep -rn "@agent-ui/render\|@agent-ui/markup" packages/vite-plugin/src packages/bridge/src packages/connect/src || echo "rendering unwired"
grep -rn "agent-ui\|data-agent" apps/demo/src || echo "demo has no agent code"
```

## Done when

- The grep prints "rendering unwired" and "demo has no agent code"; all suites green; `phase-2-rendering.md` written; board and decisions updated.
- Report written per `_launch-notes.md`, last line `TASK 15 COMPLETE` or `TASK 15 BLOCKED: <reason>`.
