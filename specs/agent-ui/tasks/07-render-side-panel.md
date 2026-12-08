# 07: Render into the side panel: wiring

Model: opus. Depends on: 04b, 06b, 07a, 07r. Read with: `README.md`, `_launch-notes.md`.

## Goal

Finish issue `issues/07-render-into-the-side-panel.md` by wiring the pieces that already exist: the renderer, side panel, modal, frame and mount transform from 07r (`packages/render`), the markup checker from 07a (`packages/markup`), the vocabulary from 06b, and the closed box from 04a, into the plugin and into `run`. After this, an agent on any app with the plugin line can render a checked view into the side panel in one `run` call. 08b adds live data and actions next, so keep the renderer's component table and the box's capabilities as the places 08b extends. The user's priority is app interactions over rendering: meet the acceptance criteria and stop, no extra polish.

## Read

- `issues/07-render-into-the-side-panel.md`: acceptance criteria; they are your done criteria. Several are met by 07r already (its report says which); re-run those through the plugin, do not rebuild them.
- `reports/07r.md`, `research/rendering.md` (the mount-point choice), `packages/render/src/index.ts`.
- `reports/07a.md` (including the note on using one sucrase copy), `packages/markup/src/index.ts`.
- `reports/06b.md` (how the vocabulary reaches the page), `reports/04b.md` (how `run` hands capabilities into the box, and the note that the box must use the app's React).
- `packages/vite-plugin/src/` (all), the `run` files in `packages/bridge/src/` that 04b and 05b name.

## Owned paths

- `packages/vite-plugin/**`, `packages/bridge/**`, `packages/types/**`, `packages/render/**`, `packages/markup/**`, `packages/box/**` (only what wiring needs)
- `apps/demo/e2e/agent-*.spec.ts` (new tests driving the demo with the plugin on). No other change in `apps/demo`.

## Do

1. Plugin: register 07r's mount transform; generate the component table as a virtual module from the vocabulary (only components the app already imports, resolved from the app's own modules); make the box and the renderer use the app's React; ship one sucrase copy in the browser bundle (07a's note). Everything rendering-related loads lazily on the first render, not at page start; state the chunk sizes.
2. `run`: `render(view, { surface, title })` with markup or a small component, `replace(id, view)`, `remove(id)`; the answer is done with what is shown and the layout facts, or the checker's errors, or a thrown component's message. Describe this in the `run` and "see the design" tool descriptions: read the design before rendering. Every view goes through the frame.
3. Browser tests on the demo through the plugin, for every acceptance criterion of issue 07, plus production build and `script-src 'self'`. Save `apps/demo/screenshots/side-panel-agent.png` of a view rendered through `run`.
4. One correction round with a real agent: the Claude Code CLI as the benchmark harness calls it (session env unset, under the `bench` lock, spending limit $2) on the demo with our tools, asked to render a summary card; make the first attempt fail on purpose (for example ask for a prop the component lacks), and record the transcript of the failed call and the corrected next call in `research/rendering.md`.

## Out of scope

- Live data, real actions, events, extra-power switches (08b). Marked divs, keep, in-place (09). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/vite-plugin test
pnpm --filter @agent-ui/render test:browser
pnpm --filter demo build && pnpm --filter demo e2e
grep -rn "agent-ui\|data-agent" apps/demo/src || echo "demo source has no agent code"
```

## Done when

- Every acceptance criterion of issue 07 is met; the report says how each was checked.
- Report written per `_launch-notes.md`, last line `TASK 07 COMPLETE` or `TASK 07 BLOCKED: <reason>`.
- If context passes about 60%, write `handoffs/07.md` and stop with `TASK 07 BLOCKED: handoff written`.
