# 03: One-line install, agent connections and permissions

Model: opus. Depends on: 02. Read with: `README.md`, `_launch-notes.md`.

## Goal

Issue `issues/03-one-line-install-connections-and-permissions.md`, all of it: the Vite plugin that puts the bridge into an app with one line and no source change, WebMCP registration, the approval hook, the three marks, subscribe/undo/preview, and the benchmark's Base UI row supplied by the plugin line. Later tasks add the `run` tool (04b), the app map (05b) and rendering (07) through this same plugin and gate, so make the plugin's injection point and the permission gate the single places those go through.

## Read

- `issues/03-one-line-install-connections-and-permissions.md`: the spec and acceptance criteria. They are your done criteria.
- `prd.md` lines 130-150 (modules 7, 11, 12) and lines 151-165.
- `research/ui-sdk.md` sections 7-9 (lines 108-130). `research/landscape.md` lines 63-68 (WebMCP). Check the current WebMCP specification (W3C Web Machine Learning CG `webmachinelearning/webmcp`) for the property name and `registerTool` shape before you write it; record what you found and the date.
- `reports/02.md` and the bridge source it describes in `packages/bridge/src/` (read `index.ts`, `tools.ts`, `runner.ts` fully; others as needed).
- `benchmarks/agent/NOTICE.md`, `benchmarks/agent/src/screens/react-base-ui-bridge.ts`, `benchmarks/agent/vite.config.ts`.

## Owned paths

- `packages/bridge/**`, `packages/vite-plugin/**`, `packages/types/**`
- `benchmarks/agent/**` with the same limits as in 02: "Copied unchanged" files stay byte-identical; `vite.config.ts`, `harness/bench.mjs` and `package.json` are already changed files and may change again (update `NOTICE.md`); new screen files are fine.

## Do

1. The plugin (`@agent-ui/vite-plugin`, default export `agentUI(options?)`): injects the bridge into the app's entry with no import in the app's source (a virtual module plus an injected script or an entry transform; choose and say why), works in `vite dev` and `vite build` (minified), `agentUI({ enabled: false })` leaves nothing of the bridge in the build (check the output). Options also carry the approval hook and the owner's permission settings for later issues, for example `agentUI({ approve: ... })` cannot hold a function across the build boundary, so decide how an app supplies its approval function at runtime without importing our package into its source as a requirement (for example a well-known global or event, plus an optional import for apps that want one) and record it in `decisions.md` under the `decisions` lock.
2. Connections: the plain JavaScript API from 02 stays; WebMCP registration where the browser has it, nothing where it does not; reading tools annotated read-only, the doing tool consequential, all as returning untrusted content; registering for a browser agent requires an approval function or is refused. Test against a faithful stand-in of the spec's API in Chromium.
3. Permission gate in the bridge, which every consequential step goes through: approval hook (yes, no, or a promise; timeout; abort signal so the app can close its prompt; stopping a turn ends any wait), marks `data-agent-confirm="<sentence>"`, `data-agent-secret`, `data-agent-hidden` (names may follow UI SDK's; check theirs in the UI SDK clone `packages/core/src/page/observe/marks.ts` and pick), covering the element and everything inside it; confirm without a hook fails "needs a person"; a closed place inside a confirm mark stays closed while searching; tool descriptions say which controls need a person before the agent tries (see-the-screen shows it).
4. Subscribe to every change the agent makes; undo of the agent's last call where the controls still exist (text, choice, toggle); preview of which controls a list of steps would touch, with current values, without acting.
5. Every tool description that returns page content says it is data, not instructions.
6. Switch the benchmark's Base UI bridge row to get the bridge from the plugin line only (a vite config for that row, or a mode; the screen file `react-base-ui.tsx` unchanged), run that row three times under the `bench` lock (spending limit $1), confirm correct with the same call count, and add the result to `RESULTS.md`. Build the benchmark app for production with the plugin and show the bridge works there (a Playwright test against `vite preview`).
7. Measure that the bridge adds no measurable work to a page no agent is using (for example: no observers or listeners until first call, a performance trace or a long-task count with and without the plugin on the demo app's Transactions screen); state the method and numbers.
8. Browser tests for every item in the issue's acceptance criteria.

## Out of scope

- `run` and the closed box (04b), the app map (05b), rendering (07), extra-power switches (08). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/vite-plugin test        # or the script you add, including the build checks
pnpm --filter agent-benchmark typecheck && pnpm --filter agent-benchmark e2e
C=<scratchpad>/uisdk/benchmarks/agent
for f in harness/task.mjs harness/browser.mjs harness/tool.mjs src/settings.ts src/screens/react-base-ui.tsx src/screens/react-ark-ui.tsx src/screens/react-ui-sdk.tsx index.html src/main.ts; do diff -q $C/$f benchmarks/agent/$f; done
```

## Done when

- Every acceptance criterion of issue 03 is met, and the report says how each was checked.
- The 02 rows still pass their browser tests (no regression).
- Report written per `_launch-notes.md`, last line `TASK 03 COMPLETE` or `TASK 03 BLOCKED: <reason>`.
- If context passes about 60%, write `handoffs/03.md` and stop with `TASK 03 BLOCKED: handoff written`.
