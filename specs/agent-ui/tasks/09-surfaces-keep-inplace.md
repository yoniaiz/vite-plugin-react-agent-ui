# 09: Surfaces: marked divs, keep, one in-place example, and the URL leak

Model: opus. Depends on: 08b. Read with: `README.md`, `_launch-notes.md`.

## Goal

Issue `issues/09-surfaces-keep-and-an-in-place-example.md`, kept lean (the user's priority is app interactions; the side-panel overlay is accepted as is): marked divs as surfaces, rendering inside a chat message, keep, and one in-place example behind a flag for the user to judge. Also close a leak 08b found: a rendered view's `<img src>` or a package component that loads a URL reaches the network even though raw network is off.

## Read

- `issues/09-surfaces-keep-and-an-in-place-example.md`: acceptance criteria; they are your done criteria.
- `reports/07r.md`, `research/rendering.md` (surfaces are cases of one idea; the mount transform), `reports/07.md`, `reports/08b.md` (follow-ups: network through the DOM; the gate's switches).
- `packages/render/src/index.ts`, `packages/vite-plugin/src/` (the transforms), the gate file in `packages/bridge/src/`.
- `apps/demo/src/screens/SupportChat.tsx` (read-only, except the one marked div below).

## Owned paths

- `packages/render/**`, `packages/vite-plugin/**`, `packages/bridge/**`, `packages/types/**`
- `apps/demo/src/screens/SupportChat.tsx` and one other demo screen: only the marked div itself (an empty `<div data-agent-surface="...">`), nothing imported. `apps/demo/e2e/agent-*.spec.ts`. `apps/demo/screenshots/`.
- `research/surfaces.md` (new): the report with screenshots for the user.

## Do

1. Marked divs: an empty `<div data-agent-surface="name">` becomes a real mount point inside the app's tree at build time (theme, router, data from inside); without the plugin it is an ordinary empty div. "See the screen" lists the surfaces with name and size; the agent renders to one by name; the side panel stays the default. Several on one screen; a div that appears later (a new chat message) is picked up.
2. Inside a chat: put a marked div in a message of the demo's chat (the only demo change for this) and show a view rendered there.
3. Keep: a "keep" button in the frame saves the view for this user in this browser; on reload it is restored; a kept view that no longer checks against the current vocabulary is dropped with a short notice. No secret values in what is stored.
4. One in-place example behind a flag: render one view next to an existing component with the same frame, layout facts and undo; undo restores the page exactly. Not a promised feature.
5. The URL leak: URL-bearing props and attributes in rendered views (`src`, `srcSet`, `href` except in-app links, `poster`, `action`, `formAction`, CSS `url(...)`, and URL props of package components such as `Avatar src`) are allowed only for the app's own origin, `data:` and `blob:` URLs, unless the network switch allows it; otherwise they are dropped and the agent's answer says which and why. Tests: an `<img>` to another origin makes no request (assert with Playwright's request log), with the switch pre-allowed it does.
6. `research/surfaces.md`: screenshots of the side panel, a marked div, the chat case and the in-place example, with the layout problems met in place, so the user can judge.

## Out of scope

- Connection adapters (11). Polish beyond the acceptance criteria. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/vite-plugin test
pnpm --filter @agent-ui/render test:browser
pnpm --filter demo build && pnpm --filter demo e2e
pnpm --filter agent-benchmark e2e
grep -rn "agent-ui" apps/demo/src || echo "demo imports nothing from this project"
```

## Done when

- Every acceptance criterion of issue 09 and item 5 pass; `research/surfaces.md` written.
- Report written per `_launch-notes.md`, last line `TASK 09 COMPLETE` or `TASK 09 BLOCKED: <reason>`.
