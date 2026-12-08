# 33: Research: how UI SDK handles advanced UI patterns, and what we need

Model: opus. Depends on: none (read-only research). Read with: `README.md`, `_launch-notes.md`.

## Goal

Before building a lab of advanced UI patterns, the user wants us to learn how UI SDK approaches them, and decide whether we need something like that at all, or whether hints in the HTML (standard ARIA, or small `data-agent-*` attributes a developer may add, like our `data-agent-note`) would guide the agent better. Read UI SDK from source, not from summaries (the user's rule for named products). Output: a design recommendation per pattern that the lab (next task) will test.

## The patterns

Virtualized lists, grids and dropdowns; infinite scroll and "load more"; pagination; data grids (sort, filter, inline edit, column menus, selection, grouping, tree grids, expandable rows); async and dependent comboboxes; date, time and range pickers; rich text and code editors; drag and drop and reorder; sliders and range sliders; file upload; color pickers; nested and hover menus, hover-only controls, context menus, long press; command palettes and keyboard shortcuts; multi-step wizards with validation; stacked modals, drawers, popovers, toasts with actions; tree views; canvas UIs (charts, maps, node editors, viewport pan and zoom); real-time lists that change while acting; shadow DOM and web components; iframes.

## Read

- UI SDK at commit `f7d6fed914f61d10928bbf66fa23ca56e13cb197`: `https://github.com/vercel-labs/ui`. A clone may exist at `<scratchpad>` paths listed in `research/ui-sdk.md`; if not, clone it into your own scratchpad and check out that commit. Read `packages/core/src/page/agent/agent.ts` (how `act`, `query` and `snapshot` reach components: the registry, component methods, how hidden or unrendered items are reached), `packages/core/src/page/observe/registry.ts`, and the folders under `packages/core/src/foundation/` (`lists`, `drag-and-drop`, `direct-manipulation`, `canvas`, `selection`, `popups`, `text`, `date`, `forms`, `shortcuts`, `number`, `color`, and others relevant), plus their docs under `apps/docs/content/docs/` for agents and for these components.
- Our side, briefly: `README.md` (root), `research/ui-sdk.md`, `research/libraries-and-apis.md`, `packages/bridge/src/` file headers (reader, finder, revealer, driver, naming, screen), `packages/live/src/runtime.ts` (what data and actions we can read), and the `data-agent-*` attributes in use (`grep -rho "data-agent-[a-z-]*" packages/bridge/src | sort -u`).

## Owned paths

- `research/ui-sdk-advanced-patterns.md` (new). Read-only everywhere else; no installs into the workspace.

## Do

1. For each pattern: what UI SDK does (with file and function names): does the component register its full item set or state with the agent even when not rendered (virtualized lists), which methods the agent calls, what the snapshot shows, what it can't do. Quote short code where it explains the mechanism.
2. For each pattern, our options, judged by the project's rules (out of the box, no catalog or registration, facts not strategy rules, no redundant dependencies, nothing reads React internals): (a) the published layer alone (what ARIA the mainstream libraries already publish for it, for example `aria-rowcount`, `aria-setsize`, `aria-posinset`, `aria-busy`, `aria-haspopup`, roles like `grid`, `treegrid`, `combobox`); (b) the code layer (live data, the app's actions); (c) an optional hint attribute a developer may add, and exactly what it would say. Recommend one per pattern, and say whether we need anything at all.
3. A short section on hints in general: which standard ARIA attributes already carry what an agent needs; whether a small family of `data-agent-*` hints is justified beyond `data-agent-note`, and if so, the minimal set with names, semantics and an example each. Keep them optional: the plugin must work without any.
4. Rank the patterns by how common they are in real React apps and how broken they are for us today (from the reports and what you read), as input for the lab's order.

## Done when

- `research/ui-sdk-advanced-patterns.md` covers every pattern with UI SDK's mechanism (from source), our recommendation, the hints section and the ranking.
- Report written per `_launch-notes.md`, last line `TASK 33 COMPLETE` or `TASK 33 BLOCKED: <reason>`.
