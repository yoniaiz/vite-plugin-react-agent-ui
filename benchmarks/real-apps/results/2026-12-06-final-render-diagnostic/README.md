No-model probes run by 10b2 after the scored render sets, under the `bench` lock; each restores the app's config and link (clones clean after).

- `probe.mjs <app>`: renders a trivial view through `window.agentUI.call("run", …)` and, on Posters Galore, replays the runner's P3 "changes with the data" steps one by one. Found the panel intercepting the click on "Add filter" (Posters), "no agent UI mount" (shadcn-admin) and a render timeout (Actual).
- `probe2.mjs actual`: the same, plus the render registry (`Symbol.for("agent-ui.render.registry")`): five route mounts, host set, no surface element.
- `p3diag.mjs` with `p3-view.js` (P3 run 1's agent script): unscored check of the view following the data and triggering the app's action; output in `p3diag-output.json`.

Run from the repository root with the toolchain line: `node benchmarks/real-apps/results/2026-12-06-final-render-diagnostic/p3diag.mjs`.
