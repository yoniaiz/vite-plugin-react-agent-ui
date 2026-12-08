# 07r: Renderer, side panel and frame (standalone package)

Model: opus. Depends on: 04a, 07a. Read with: `README.md`, `_launch-notes.md`.

## Goal

Modules 9 of the PRD, built as its own package ahead of the wiring in 07: take a checked markup tree (07a), render it with real React components inside the host app's React tree, below the app's providers, in a side panel or a modal, inside the frame, with any logic running in the closed box (04a). Also solve the hard part of issue 07: finding the mount point inside the app's tree with no app code. 07 then wires this into the plugin, the bridge and `run`.

## Read

- `issues/07-render-into-the-side-panel.md`: the spec. Yours: "Rendering inside the app", "The side panel", "The frame", "The answer" (as a render result), "Changing it", and the "Keep in mind" about the mount point. Not yours: the `run` wiring, the plugin, the agent correction round.
- `prd.md` lines 130-150 (module 9) and 165-174 ("Rendering").
- `reports/04a.md` and `research/closed-box.md` (component section), `packages/box/src/index.ts`.
- `reports/07a.md`, `packages/markup/src/index.ts`.
- `apps/demo/src/main.tsx`, `apps/demo/src/router.tsx`, `apps/demo/src/theme.ts`, `apps/demo/src/styles/app.css` (read-only).

## Owned paths

- `packages/render/**` (new package `@agent-ui/render`)
- `research/rendering.md` (new)

## Do

1. Mount point: evaluate ways to place a host inside the app's tree below its own providers with no app code, as a Vite transform this package exports (07 will register it in the plugin): wrapping what the app passes to `createRoot().render()`; a transform on the router's root route element; others you find. Test each on the demo (through a test-only Vite config in `packages/render/` pointing at `apps/demo`, port above 6000) and on a fixture app whose providers sit inside `App`. Proof of "inside the tree": rendered UI reads the app's Mantine theme and navigates with the app's router (`useNavigate`). Write `research/rendering.md` (options, results, choice, limits) and append the choice to `decisions.md` under the `decisions` lock.
2. Surfaces as one idea with cases: side panel (beside the page, not covering or changing it; it may push or overlay, choose and say why), modal; 09 will add marked divs and in-place positions as more cases of the same thing.
3. Frame on every view: title, a small "made by the assistant" mark, close, undo, building state, polite error state, tabs for several views. No view renders without it. Styled from the app's tokens (CSS custom properties found at runtime, plus the code reader's tokens when passed in).
4. Renderer: a checked tree becomes React elements of the app's real components, resolved through a component table passed in (07 builds that table from the vocabulary in a virtual module). Local components and handlers the agent wrote run in the closed box. Error boundary per view. Layout facts after render: empty, overflows its container.
5. API, for example `createRenderHost(...)` with `render(view) -> { id, shown, layout } | { errors }`, `replace(id, view)`, `remove(id)`, `undo()`, `onClose`.
6. Browser tests on the demo through the test config: a summary card of the demo's own components in the panel; a throwing component shows the error state and the app keeps working; empty and overflowing views reported; undo removes, close hides, a second view is a second tab; theme and router from inside; production build; strict CSP `script-src 'self'`. Save `apps/demo/screenshots/side-panel.png` (screenshots folder is shared output, allowed).

## Out of scope

- Wiring into `@agent-ui/vite-plugin`, `@agent-ui/bridge` or `run` (07). Live data and actions (08b). Any change to `apps/demo` source or config. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm exec vitest run packages/render
pnpm --filter @agent-ui/render test:browser
grep -rn "agent-ui\|data-agent" apps/demo/src || echo "demo source has no agent code"
```

## Done when

- The tests above pass (output pasted); `research/rendering.md` explains the mount point.
- Report written per `_launch-notes.md`, last line `TASK 07r COMPLETE` or `TASK 07r BLOCKED: <reason>`.
