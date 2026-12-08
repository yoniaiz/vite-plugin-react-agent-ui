# Notice

This folder contains a copy of the agent benchmark from Vercel's UI SDK.

- Source repository: https://github.com/vercel-labs/ui
- Source folder: `benchmarks/agent`
- Commit: `f7d6fed914f61d10928bbf66fa23ca56e13cb197`
- Copied: 2026-12-05
- License: Apache License 2.0, in [`LICENSE`](LICENSE), copied from the root of the source repository. The source repository has no `NOTICE` file.

## Copied unchanged

`harness/browser.mjs`, `harness/task.mjs`, `harness/tool.mjs`, `src/main.ts`, `src/settings.ts`, `src/styles.css`, `src/screens/react-base-ui.tsx`, `src/screens/react-ark-ui.tsx`, `src/screens/react-ui-sdk.tsx`, `index.html`, `tsconfig.json`.

`UPSTREAM-README.md` is the source folder's `README.md`, renamed and unchanged.

## Changed

Only the React rows are copied, so these files were changed to run without Vue and Svelte:

| File | What changed |
| --- | --- |
| `package.json` | Removed the Vue and Svelte dependencies (`@ui-sdk/svelte`, `@ui-sdk/vue`, `bits-ui`, `reka-ui`, `svelte`, `vue`, `@sveltejs/vite-plugin-svelte`, `@vitejs/plugin-vue`, `svelte-check`, `vue-tsc`). `@ui-sdk/core` and `@ui-sdk/react` changed from `workspace:*` to the published `0.1.0-beta.24`, the version at that commit. `typecheck` changed from `vue-tsc --noEmit && svelte-check ...` to `tsc --noEmit`. Added an `e2e` script for `e2e/screens.spec.ts`. Added a `dev:agent-ui` script (`vite --mode agent-ui`) and the workspace dev dependency `@agent-ui/vite-plugin` (issue 03). JSON has no comments, so this file carries no modification line. |
| `vite.config.ts` | Only the React plugin; the Vue and Svelte plugins were removed. In mode `agent-ui` (issue 03) it adds this project's plugin line, `agentUI()` from `@agent-ui/vite-plugin`, aliases `@ui-sdk/core/agent` to `src/agent-ui-harness.ts`, and builds into `dist-agent-ui/`. Without that mode it is as before. In mode `agent-ui`, `vite preview` also sends a strict content security policy (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'`, no `unsafe-eval`), so the production-build check runs `run` under it (issue 04b). A first line says it was modified. |
| `harness/bench.mjs` | `frameworks` keeps its `react` entry unchanged; the `vue` and `svelte` entries were removed. A `react-bridge` entry was added with two rows, `Base UI + bridge` and `Ark UI + bridge` (screens `react-base-ui-bridge` and `react-ark-ui-bridge`, tools `agent`), so they run with `--framework react-bridge` without re-running the baseline rows. A `react-plugin` entry (issue 03) has one row, `Base UI + plugin` (the unchanged screen `react-base-ui`, tools `agent`); for it the app is started with the `dev:agent-ui` script, and the check for an already running app also requires the plugin's injected script, so a dev server without the plugin is not reused. Issue 04b added a `react-bridge-run` entry (`Base UI + bridge (run)` and `Ark UI + bridge (run)`, screens `react-base-ui-bridge-run` and `react-ark-ui-bridge-run`), a `react-bridge-compare` entry (`Base UI + bridge (run)` beside `Base UI + bridge (steps)`), and a `--task` flag (`settings`, the default, loads the unchanged `harness/task.mjs`; `email-off` loads `harness/task-email-off.mjs`). The task name is printed with each run and kept in `results.json`. Task 18 added three `--task` values (`paraphrase-terse`, `paraphrase-chatty`, `paraphrase-renamed`), a `react-base-ui-pair` entry (the `Base UI` browser row beside `Base UI + bridge (run)`), and keeps the model ids the CLI reports (`modelUsage` keys) as `models` on each run. Task 21 keeps the cost of the start-up check (`Reply with ok.`) as `checkCost` in `results.json`. A first line says it was modified. |

## Not copied

The Vue and Svelte screens, `src/vue-shim.d.ts`, `svelte.config.js` and `tsconfig.svelte.json`.

## Added here

`README.md`, `NOTICE.md`, `RESULTS.md`, `playwright.config.ts`, `e2e/screens.spec.ts` and `results/`.

`src/screens/react-base-ui-bridge.ts` and `src/screens/react-ark-ui-bridge.ts` (issue 02) import the unchanged Base UI and Ark UI screens, create this project's bridge (`@agent-ui/bridge`, a new workspace dependency in `package.json`) and set `window.__agent` and `window.__agentTools` before mounting. The harness opens agent rows with `&agent`, so `src/main.ts` first creates a ui-sdk agent as it does for the ui-sdk row; the bridge screen replaces it before the harness reads the tools. That agent only tracks ui-sdk components, which these screens do not use. No harness file other than `harness/bench.mjs` changed.

`src/agent-ui-harness.ts` (issue 03) is used only in mode `agent-ui`. The unchanged `src/main.ts` creates the agent for `&agent` with `createAgent()` and `agentTools` from `@ui-sdk/core/agent`; in that mode the alias points that import at this file, which returns the bridge the plugin put on the page (`window.agentUI`) and its tools. So the harness reads our tools from `window.__agent` and `window.__agentTools` as before, while the bridge comes only from the plugin line, and no screen file is involved.

`src/screens/react-base-ui-bridge-run.ts` and `src/screens/react-ark-ui-bridge-run.ts` (issue 04b) are the same as the bridge screens but hand the harness the bridge's default tools, `run`, `see_screen` and `find`. Since 04b the two issue 02 screens hand it `stepsTools` (`operate`, `see_screen`, `find`) explicitly, so those rows still mean the steps tool.

`harness/task-email-off.mjs` (issue 04b) is the conditional task, "in the Email notifications, turn off whatever is on", with its own `prompt` and `isCorrect` (one save, every Email switch off, everything else as at the start). Its prompt text, rules and tool list are copied from `harness/task.mjs` with only the task lines changed, and it imports `toolPath` from that file, which stays unchanged.

`harness/task-paraphrase-terse.mjs`, `harness/task-paraphrase-chatty.mjs` and `harness/task-paraphrase-renamed.mjs` (task 18) word the settings task three other ways for the same end state. Each takes `prompt` from `harness/task.mjs` with only its task text swapped, and reuses that file's `isCorrect` and `system` as they are.

`e2e/plugin-build.spec.ts` (issue 03) runs against a production build in mode `agent-ui` served by `vite preview`. `playwright.config.ts` has two projects for it: `dev` (the earlier checks) and `plugin-build`.
