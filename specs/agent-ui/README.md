# Agent UI plugin: specs

This folder is the design record of the project, kept in the repository as context for future work. It holds the decisions, the PRD, the issues, the research, and the brief and report of every task. Phase 1 was produced by coding agents (Claude Code) working one task brief each, with an orchestrating agent that wrote the briefs, checked the work and set the board below, and the user deciding the design and the open questions. The reports are the agents' own accounts, checked by the orchestrator; the benchmark numbers they quote are in `benchmarks/**/results`. How the agents worked is in `_launch-notes.md`, with the placeholders used for local paths. The text below it is as it was during the work.

Planning material for the project in this repository, written on 2026-12-05 at the end of a design session. Nothing is built yet: the repository held no code when these were written.

## Read in this order

0. `phase-1-summary.md`: where phase 1 ended, the numbers, what held and what didn't (2026-12-06).

1. `decisions.md`: what was agreed, deferred and rejected, with reasons. Read it first, every session.
2. `prd.md`: the product requirements built from those decisions.
3. `issues/`: the work, one issue per pull request, in dependency order. All of them can be done without the user.
4. `research/`: what was learned about competitors and benchmarks. Read the file that matches the issue you are working on.

## What the project is, in three sentences

A Vite plugin for React apps that lets any AI agent operate the UI that is on screen and render new UI inside the app, with one line of setup. It learns the app by itself at build time, so there is no catalog to register and no components to rebuild. The claim to prove is that this matches what Vercel's UI SDK and Google's A2UI each do, without the work either one asks of the developer.

## Research files

| File | What it holds |
| --- | --- |
| `research/landscape.md` | Who else is in this space, in three groups, and where the gap is. WebMCP status, DESIGN.md, prompt-injection figures. |
| `research/ui-sdk.md` | Vercel UI SDK read from source: how its agent bridge and benchmark work, and what to take from it. The first proof target. |
| `research/generation-libraries-and-benchmarks.md` | How A2UI, OpenUI, json-render and others describe generated UI and let it do things. OpenUI's generation benchmark. How researchers evaluate generated UI. |
| `research/initial-plan.md` | Summary of the first plan from an earlier agent, with what was kept and what was dropped. Background only. |

## Glossary

- **Bridge**: the runtime part in the page that agents talk to.
- **Published layer**: what the page already publishes for assistive technology, such as roles, names and states. The bridge reads standard controls from it and acts by simulating what a person does.
- **Code layer**: what the build step reads from the source code, such as component names, props, usage, routes and callbacks.
- **Closed box**: the interpreter that runs scripts and components the agent writes. It reaches only what it is handed and has no network, session or page access.
- **App map**: the build-time map of every screen, what lives on it and how to get there.
- **Building blocks**: the components the app uses, which the agent can render with.
- **Vocabulary**: the building blocks together with how the app really uses them.
- **Surface**: a named place where rendered UI appears. The default side panel is one; a div the developer marks is another.
- **Mark**: an attribute the app puts on an element to say an agent's step needs a person (confirm), may fill but never read a value (secret), or must not see a region (hidden).
- **See tools**: the three reading tools: see the screen, see the app, see the design.
- **`run`**: the single doing tool. It takes a short script.
- **Operate**: act on UI that is already there. **Render**: add new UI.

## Needs the user

These are not in `issues/` because they cannot be finished without the user.

- **The language experiment on the generation benchmark.** It needs API keys for several model providers and a budget, and OpenUI's benchmark repository shows no license.
- **Security review of the closed box** before anything is released.
- **Judging the in-place example and the side panel** once they can be seen.
- **Name, license and when to publish**, including how head-to-head numbers are presented.
- **Benchmark runs cost model usage.** By UI SDK's published figures, one three-run set of the four React rows is about $1.30.

## Working rules for agents picking up an issue

- Read `decisions.md`, `prd.md` and the issue before writing code.
- Git belongs to the user. Do not stage, commit, stash or switch branches unless asked.
- If the implementation changes the plan, add an "Implementation notes" section to the issue and update `decisions.md`.
- The first plan in `research/initial-plan.md` is background. Where it disagrees with `decisions.md`, `decisions.md` wins.

## Orchestration board

Shared memory for agent runs. Every agent reads this README, `_launch-notes.md` and its brief in `tasks/` first. Agents write `reports/<ID>.md`, and `handoffs/<ID>.md` when low on context. Not a git repository yet; git belongs to the user.

Status: `todo`, `running (<terminal>)`, `review`, `done (verified)`, `blocked (<reason>)`. Only the orchestrator sets `done`, after checking the work.

| ID | Task | Depends on | Model | Owned paths | Status | Report |
| --- | --- | --- | --- | --- | --- | --- |
| 01a | [Workspace skeleton](tasks/01a-workspace.md) | none | opus | root config files, `packages/**`, `e2e/**` | done (verified) | [01a](reports/01a.md) |
| 01b | [UI SDK benchmark copy and baseline](tasks/01b-benchmark-baseline.md) | 01a | opus | `benchmarks/agent/**` | done (verified) | [01b](reports/01b.md) |
| 02 | [Operate bridge on the published layer](tasks/02-operate-bridge.md) | 01 | opus | `packages/bridge/**`, `packages/types/**`, `benchmarks/agent/**` | done (verified) | [02](reports/02.md) |
| 04a | [Closed box: choose the interpreter](tasks/04a-closed-box.md) | 01 | opus | `packages/box/**`, `research/closed-box.md` | done (verified) | [04a](reports/04a.md) |
| 05a | [Code reader: app map from source](tasks/05a-code-reader.md) | 01 | opus | `packages/code-reader/**` | done (verified) | [05a](reports/05a.md) |
| 05d | [Demo app](tasks/05d-demo-app.md) | 01 | opus | `apps/demo/**` | done (verified) | [05d](reports/05d.md) |
| 10a | [Pick three real apps and fix the task set](tasks/10a-real-apps.md) | 01 | opus | `research/real-apps.md`, proof-apps folder | done (verified) | [10a](reports/10a.md) |
| 03 | [One-line install, connections, permissions](tasks/03-install-connections-permissions.md) | 02 | opus | bridge, vite-plugin, types, benchmarks/agent | done (verified) | [03](reports/03.md) |
| 06a | [Code reader: vocabulary and design facts](tasks/06a-vocabulary.md) | 05a, 05d | opus | `packages/code-reader/**` | done (verified) | [06a](reports/06a.md) |
| 04b | [`run` through the closed box](tasks/04b-run-tool.md) | 03, 04a | opus | bridge, box, benchmarks/agent | done (verified) | [04b](reports/04b.md) |
| 05b | [App map in the plugin, see the app, navigation, cross-screen task](tasks/05b-app-map-in-the-plugin.md) | 04b, 05a, 05d | opus | vite-plugin, bridge, types, `benchmarks/cross-screen/**`, demo vite config | done (verified; cross-screen 2-call target met 1/3, median 3 vs 10 for browser tools) | [05b](reports/05b.md) |
| 06b | [See the design in the plugin and bridge](tasks/06b-see-the-design.md) | 05b, 06a | opus | vite-plugin, bridge, types, small code-reader fixes | done (verified); `see_design` is phase 2 (issue 06), unwired by 15: [plan](phase-2-rendering.md) | [06b](reports/06b.md) |
| 07a | [Markup reader and checker](tasks/07a-markup-checker.md) | 06a | opus | `packages/markup/**` | done (verified); phase 2 (issue 07), unwired by 15: [plan](phase-2-rendering.md) | [07a](reports/07a.md) |
| 07r | [Renderer, side panel and frame](tasks/07r-renderer-and-panel.md) | 04a, 07a | opus | `packages/render/**`, `research/rendering.md` | done (verified); phase 2 (issue 07), unwired by 15: [plan](phase-2-rendering.md) | [07r](reports/07r.md) |
| 07 | [Render into the side panel](tasks/07-render-side-panel.md) (wiring, on top of 07r) | 04b, 06b, 07a, 07r | opus | done (verified); phase 2 (issue 07), unwired by 15: [plan](phase-2-rendering.md) | [07](reports/07.md) |
| 08a | [Live data layer](tasks/08a-live-data-layer.md) | 06a | opus | `packages/live/**` | done (verified) | [08a](reports/08a.md) |
| 08b | [Wire rendered UI to live data and actions](tasks/08b-wire-live-data.md) | 07, 08a | opus | done (verified); rendered-view parts are phase 2 (issue 08), unwired by 15: [plan](phase-2-rendering.md) | [08b](reports/08b.md) |
| 09 | [Surfaces, keep, in-place example, URL leak](tasks/09-surfaces-keep-inplace.md) | 08b | opus | done (verified); phase 2 (issue 09), unwired by 15: [plan](phase-2-rendering.md) | [09](reports/09.md) |
| 11 | [Connections: adapters, discovery, skill, tested across libraries](tasks/11-connections-adapters-discovery.md) | 08b | opus | `packages/connect/**`, `skills/agent-ui/**`, `apps/connect-examples/**` | done (verified) | [11](reports/11.md) |
| 12 | [Optimization experiments](tasks/12-optimization-experiments.md) | 10b, 11 | opus | per idea | done (verified; 17/18 again; calls 134 → 85, time 486 → 272 s, cost $1.19 → $0.83; P1 run 1 lost to react-admin's undo)| [12](reports/12.md) |
| 10c | [Real-apps runner and browser-tools baseline](tasks/10c-real-apps-runner.md) | 10a | opus | `benchmarks/real-apps/**` | done (verified) | [10c](reports/10c.md) |
| 10b1 | [Real apps with our tools: operate, cross-screen, refuse](tasks/10b1-real-apps-interactions.md) | 05b, 10c | opus | `benchmarks/real-apps/**` | done (verified; shadcn better than browser, Actual 0/3, Posters Galore no bridge) | [10b1](reports/10b1.md) |
| 10f-a | [Bridge fixes from the real apps](tasks/10fa-bridge-fixes.md) | 10b1, 07 | opus | `packages/bridge/**`, `packages/types/**` | done (verified) | [10f-a](reports/10f-a.md) |
| 10f-b | [Install fix, react-admin routes, agent-readiness report](tasks/10fb-install-map-readiness.md) | 10b1, 07 | opus | `packages/vite-plugin/**`, `packages/code-reader/**` | done (verified) | [10f-b](reports/10fb.md) |
| 10f-r | [Rerun the real-app interaction tasks](tasks/10fr-real-apps-rerun.md) (plus hash-route fix and naming from component props) | 10f-a, 10f-b, 08b | opus | `benchmarks/real-apps/**`, `packages/bridge/**`, `packages/live/**` (propsAt, allowed by t34), `packages/types/**` | done (verified; 16/18 vs browser 15/18; package suites to recheck in final pass) | [10f-r](reports/10f-r.md) |
| 13 | [Teaching the agent the app's flows: four variants, measured](tasks/13-flow-knowledge.md) (user approved 2026-12-06; works on a copy, patch applied after 09) | 10f-r | opus | `benchmarks/real-apps/**`, `handoffs/13.patch`, `research/flow-knowledge.md` | done (verified; A1 3/3 at 7 calls with A, saved right at call 2 with A+C; B not kept; patch applied to the workspace on t34's go)| [13](reports/13.md) |
| 14 | [Keep see_screen small, report new rows, fix the plugin flake](tasks/14-small-answers-and-flake.md) | 13 | opus | bridge, live, types, plugin (flake) | done (verified) | [14](reports/14.md) |
| 24 | [Build the packages and prove the one line from a packed install](tasks/24-build-and-pack.md) | 23 | opus | `packages/*/package.json`, build configs | done (verified) | [24](reports/24.md) |
| 25 | [Open-source housekeeping: local traces, license, project files, CI](tasks/25-open-source-housekeeping.md) | 23 | opus | `specs/**`, benchmark docs, root project files | done (verified) | [25](reports/25.md) |
| 26 | [Adversarial security review and stress test](tasks/26-security-stress-test.md) | 23 | opus | `packages/box/**`, bridge/live/plugin `src` for fixes | done (verified; 10 real issues fixed with tests) | [26](reports/26.md) |
| 33 | [Research: how UI SDK handles advanced UI patterns, and what we need](tasks/33-ui-sdk-advanced-patterns.md) (user asked, 2026-12-07) | none | opus | `research/ui-sdk-advanced-patterns.md` | done (verified) | [33](reports/33.md) |
| 43 | [Final measuring run on the release code](tasks/43-final-run.md) | 44, 45, full test gate | opus | `benchmarks/**` results | done (verified; hash 6d36014e, ours 26/27, $2.36) | [43](reports/43.md) |
| 46 | 0.1.1 follow-ups (queued, not started): an Archive answer said its Undo notice closed while `see()` still listed it (43, seen once); say plainly that an Undo is gone when the next call wants it (43); catch `window.showOpenFilePicker` (44); undo on native `<select multiple>` (44); re-register WebMCP when the tool list changes (44); benchmark harnesses don't unset `ANTHROPIC_API_KEY` (43) | none | opus | bridge, connect, `benchmarks/**` harness env | todo (after 0.1.0) | |
| 47 | A confirm step inside a menu fails after approval: clicking Allow outside the menu closes it, so the item is gone ("left the page while waiting for approval"); reopen and find the same control again (found by the user in the playground, 2026-12-08) | none | opus | bridge | done (verified; new Mantine row-menu test fails before, passes after; bridge suite 236/236) | |
| 48 | An approved confirm step's answer said only "pressed", so the agent told the user "the app didn't ask me to confirm"; the answer now says the step needed a person and the app's approval allowed it (found in the demo recording, 2026-12-08) | 47 | opus | bridge | done (verified; bridge suite 236/236, connect suite green) | |
| 58 | Lean README and docs: rewrite both READMEs in the shape of well-liked packages (react-grab, sonner, AI SDK), move details to `docs/` (chat libraries, coding and browser agents, safety, app map, reference, limits), dev material to CONTRIBUTING; three independent reviews (newcomer, fact-check, editor) applied; release 0.1.2 so npm shows it (user go, 2026-12-11) | 56 | opus | READMEs, `docs/`, CONTRIBUTING | done (verified; npm README ~2,300 → ~1,000 words, GitHub README ~3,300 → ~1,480; 7 docs pages; four reviews (newcomer, fact-check, editor, final) applied; snippets type-check per the final review; all links resolve; 0.1.2) | |
| 57 | `agentUITools()` (AI SDK, an agent running in the page) creates its approvals but never hands them out, so a step marked `data-agent-confirm` waits out the 5-minute timeout with no way for the app to show or answer it (`packages/vite-plugin/src/connect/ai-sdk.ts`; found by the fact-check review, 2026-12-11). Give the app the approvals, like `useAgentUIChat` and `createToolRunner` do | 56 | opus | `packages/vite-plugin/src/connect` | done (verified; `createAgentUITools()` returns `{ tools, approvals, stop }`, `agentUITools()` unchanged; the three confirm tests now run for the in-page AI SDK flow: 3 failed before, pass after, and stop ends a waiting approval through the AI SDK abort signal; adapter suite 32 passed 11 skipped; typecheck clean, vitest 228/228, plugin vitest 5/5 + Playwright 54 passed 2 skipped; docs, CHANGELOG 0.1.3 unreleased, version 0.1.3) | [57](reports/57.md) |
| 56 | One package: move `agent-ui-connect` into `vite-plugin-react-agent-ui` as subpath entries (`/tools`, `/ai-sdk`, `/ai-sdk/server`, `/assistant-ui`, `/copilotkit`, `/ag-ui`), chat libraries as optional peers, release 0.1.1 (the user: "that is stupid why two packages", 2026-12-11; both 0.1.0 uploads were staged on npm and approved by the user while the merge ran; `agent-ui-connect` is to be unpublished) | 55 | opus | `packages/connect`, `packages/vite-plugin`, apps importing connect, docs, release workflow | done (verified; `agent-ui-connect` merged into the plugin, `packages/connect` deleted; subpaths `/tools` (also takes connect's root exports), `/ai-sdk`, `/ai-sdk/server`, `/assistant-ui`, `/copilotkit`, `/ag-ui` built into `dist/connect`; chat libraries optional peers with connect's ranges; plugin 0.1.1; typecheck clean, vitest 228/228, bridge suite 254/254, moved adapter tests 29 passed 11 skipped, plugin vitest 5/5 + Playwright 54 passed 2 skipped, playground mock e2e 14/14; tarball 51 files, only dist/README/LICENSE/package.json, no workspace:/catalog:/@agent-ui deps; fresh Vite 8.4.2 app with no chat library: tsc, build, dev `run` fill + press, MCP tools/list, preview all pass; with `ai` + `@ai-sdk/react`, `/ai-sdk` + `/tools` build and run; Vite 6.4.6 and 7.3.8 install with no ERESOLVE, tsc and build pass; safety scan no PACKAGE finding, SECRET only known constants) | [56](reports/56.md) |
| 55 | Release prep for 0.1.0: a publish workflow (tag → build → `npm publish --provenance` for `vite-plugin-react-agent-ui` and `agent-ui-connect`), a CHANGELOG, package metadata (keywords, homepage, bugs), and a smoke test that installs the packed tarballs into a fresh Vite + React app and drives it (user go, 2026-12-09) | 53 | opus | `.github/workflows`, package.json metadata, CHANGELOG | done (verified; both tarballs hold only dist, README, LICENSE, package.json, no workspace: or @agent-ui deps; fresh Vite 8.4.2 + React 19 app from the tarballs: tsc and `vite build` clean, `run` fill + press works in dev and preview, MCP tools/list answers; publish dry run ok; before tagging: add `NPM_TOKEN`, make the repo public for provenance; `vite` peer widened to `^6.0.0 || ^7.0.0 || ^8.0.0` after the same smoke test plus a router app (see_app, go, data, live map update) passed on Vite 6.4.6, 7.3.8 and 8.4.2, dev and preview; plugin README links the repo README; plugin typecheck clean, tests vitest 5/5, Playwright 54 passed, 2 skipped) | [55](reports/55.md) |
| 54 | Playground: the Embeds page in the mock model and the mock e2e; the e2e server passes `--bypass-lock` so it runs beside a dev server (user go, 2026-12-09) | 51 | opus | `apps/playground` | done (verified; playground mock e2e 14/14 with the new Embeds test, run beside the user's dev server; playground typecheck clean) | |
| 53 | user-event's `setup()` always calls `attachClipboardStubToView(view)`, so once the bridge first acts, the app's `navigator.clipboard` (page and every frame it acted in) is a test stub: an app's own "Copy" button stops reaching the real clipboard for the person, for the rest of the session (since phase 1; reported by task 52, confirmed in user-event 14.6.14 `setup/setup.js`). Keep the real clipboard, check a copy button still copies after a `run`; also let a removed frame's user-event instance go (memory only) | 52 | opus | bridge | done (verified; the bridge reads the own `clipboard` descriptor on each window's `navigator` before user-event's setup and puts it back after, so the app's `navigator.clipboard` stays the browser's; user-event instances in a `WeakMap` by document, so a removed frame's document is collected (checked once over CDP GC); 2 new frames tests (page and same-origin frame: prototype check and a real Copy write/read) fail before, pass after; bridge suite 254/254, vitest 228/228, typecheck clean; probe 64/4/0/1, no case changed; README Limits still true, unchanged) | [53](reports/53.md) |
| 52 | After the bridge acts inside a same-origin iframe, a later React commit that removes the iframe throws "Could not determine window of node" and the app stops rendering: user-event patched `focus` in the frame's window, focus stays on the frame's button, and React's focus restore after the commit calls that patched `focus` once the frame's window is gone (found 2026-12-09 on the playground Embeds page: `press("Save preferences")` in the frame, then `go("/payment")`; the chat hid it because typing there moved focus out) | 51 | opus | bridge | done (verified; when the bridge sets up user-event for a window it keeps that window's native `focus`/`blur`, and an element whose document has lost its window gets them instead of the patch; the new frames test (act in the frame, the app removes it, then shows it again) fails before, passes after; bridge suite 252/252, vitest 228/228, typecheck clean; probe 64/4/0/1, no case changed; playground repro: before, a page error and `/embeds` never rendered; after, no error, and it renders) | [52](reports/52.md) |
| 51 | A cross-origin frame is only named when a step fails, so reading never shows it: in the playground (2026-12-09) the user asked "what about card?" on Embeds and the agent, after `see_screen`, `find("card")` and `see_app("card")` showed nothing, went to `/payment` and filled that form instead; told the form was there, `find("Card number")` and `find("Pay")` still said only "Nothing fits". Name unreachable frames (title, origin, "no script on this page can reach it") in `see_screen`, `see()` and `find`'s nothing-fits answer, and make the failed step lead with the frame rather than the app map's "go to /payment" hint | 40 | opus | bridge | done (verified; one `unreachable` fact from the reader in `see_screen`, every `find`, a `run` that reads, and leading a failed step; the map hint after a frame is a fact, without "Go there first"; 6 new bridge tests and the reworded task 40 test fail before, pass after; bridge suite 251/251, vitest 228/228, typecheck clean, connect 29 passed, 11 skipped; probe 64/4/0/1, no case changed) | [51](reports/51.md) |
| 50 | Spike: a general component path (bippy finds the component that owns the target, call its own change callback, read the value back), no library- or widget-specific code; measured with the free pattern-lab probe in three arms (today's driver, component path with driver fallback, component path alone) against the history 24/69 before the widget waves and 60/69 after (user go, 2026-12-09) | 49 | opus | bridge, vite-plugin, `benchmarks/patterns` | done (probe A 60/4/1/4; B 56/4/1/8, round 2 58/4/1/6; C alone 35/6/1/27, round 2 40/6/1/22; component path alone holds 26 of 47 acting cases vs 44 for the driver; 3 silent wrongs in round 1, 1 left in C round 2; verdict: does not replace the widget code; bridge suite 237/237; spike code and bippy removed afterwards, report and probe results kept) | [50](reports/50.md) |
| 49 | Two approval follow-ups found by the user in the playground (2026-12-09): `press("Confirm")` with no dialog open pressed the sidebar link "Orders Table, row menus, a confirm" (after an approved delete no dialog opens; the lone confirm word fell through to word matching); an approved step says "the app's approval allowed it", so the agent told the user "the app approved" when the person did | 48 | opus | bridge | done (verified; new Mantine test fails before, passes after; bridge suite 237/237, connect suite 29 passed, 11 skipped; the no-dialog rule then narrowed to "Confirm" only) | [49](reports/49.md) |
| 44 | Release code fixes: 27's must-fix items, false "pressed" on code-opened file pickers, MCP confirm answer, three flaky tests, CopilotKit example type error, multi-select undo, searchable Select leftover text (user go, 2026-12-08) | none | opus | `packages/*/src`, `packages/*/test`, `packages/types`, `apps/connect-examples/**` | done (verified; full gate green, tarball install checked) | [44](reports/44.md) |
| 45 | Release docs: README limits, `run` function list, benchmarks README, playground README, repository URL (user go, 2026-12-08) | none | opus | root docs, package READMEs, `package.json` `repository` fields | done (verified) | [45](reports/45.md) |
| 42 | [Act on an Undo notice in the same script; file upload wording](tasks/42-undo-notice-and-upload.md) | 31 | opus | bridge | done (verified; lab 60/4/1/4) | [42](reports/42.md) |
| 41 | [CopilotKit server runtime, and every adapter through the real provider](tasks/41-copilotkit-runtime-and-real-runs.md) (user go 2026-12-07) | 29 | opus | `packages/connect/**`, connect examples | done (verified; 7/7 through OpenRouter) | [41](reports/41.md) |
| 35 | [Wave truth: answers that never mislead](tasks/35-wave-truth.md) | 34 | opus | bridge | done (verified; truth tests 0/10 -> 10/10) | [35](reports/35.md) |
| 36 | [Wave tables: headers, sort, row naming, grid cells, pagers](tasks/36-wave-tables.md) | 35 | opus | bridge | done (verified; tables 8/8, agents 3 calls) | [36](reports/36.md) |
| 37 | [Wave dates and the rest of selects](tasks/37-wave-dates.md) | 36 | opus | bridge | done (verified; dates and selects, agents 7/7) | [37](reports/37.md) |
| 38 | [Wave unrendered: virtualized, infinite scroll, load more, trees](tasks/38-wave-unrendered.md) (user: fix all waves before release) | 37 | opus | bridge, live | done (verified; lab fails 19 -> 14, agents 5/5) | [38](reports/38.md) |
| 39 | [Wave menus and keys](tasks/39-wave-menus-keys.md) | 38 | opus | bridge | done (verified; lab fails 14 -> 10) | [39](reports/39.md) |
| 40 | Wave shadow DOM and same-origin frames, plus a clear answer for a cross-origin frame (reopened by the user, 2026-12-09; lab cases frames same-origin and cross-origin, web-component shadow-buttons and shadow-input) | 49 | opus | bridge | done (verified; probe 64 pass, 4 after a look, 0 partial, 1 fail, was 60/4/1/4, no case worse; 8 new bridge tests fail before, pass after; bridge suite 245/245, vitest 228/228, typecheck clean) | [40](reports/40.md) |
| 34 | [Pattern lab: measure every advanced UI pattern](tasks/34-pattern-lab.md) (user go, 2026-12-07) | 33, 32 before measuring | opus | `apps/pattern-lab/**`, `benchmarks/patterns/**` | done (verified; 24/69 probes pass, 8/18 agents, 7 misleading answers) | [34](reports/34.md) |
| 32 | [Bridge: selects (options, clean failures, stock Mantine) and unnamed pagination](tasks/32-mantine-select-pagination.md) (found by 30) | 28 | opus | bridge, playground workarounds removed | done (verified; bench:check green) | [32](reports/32.md) |
| 31 | [Drag and drop, sliders, radio groups, native selects](tasks/31-drag-and-drop.md) (user asked, 2026-12-06) | 39 | opus | bridge, playground board page | done (verified; lab fails 10 -> 5) | [31](reports/31.md) |
| 30 | [Playground app: chat with an agent that uses the app](tasks/30-playground.md) (user asked, 2026-12-06) | 26 | opus | `apps/playground/**` | done (verified; mock 10/10; real messages pending) | [30](reports/30.md) |
| 29 | [AG-UI adapter, MCP endpoint, real-provider tests](tasks/29-ag-ui-mcp-real-providers.md) (user asked, 2026-12-06) | 26 | opus | `packages/connect/**`, connect examples, plugin MCP file | done (real-provider runs completed in 41) | [29](reports/29.md) |
| 28 | [A/B test: the app component behind each control](tasks/28-component-names-ab.md) (user asked, 2026-12-06) | 26 | opus | bridge, live, `benchmarks/**` | done (verified; not kept, reverted) | [28](reports/28.md) |
| 27 | [Final release-quality review](tasks/27-release-review.md) | 24, 25, 26 | opus | | stopped by the user (agent t65 idle, was reading only) | |
| 23 | [Final run of every benchmark on the final phase 1 code](tasks/23-final-run.md) | 22 | opus | `benchmarks/**` results only | done (verified; code a25c356e, real apps 18/18) | [23](reports/23.md) |
| 22 | [Cap the first see_app answer on large apps](tasks/22-cap-see-app.md) (found by 21) | 21 | opus | bridge | done (verified) | [22](reports/22.md) |
| 21 | [Guards so regressions don't come back](tasks/21-regression-guards.md) (user asked, 2026-12-06) | 20 | opus | bridge and live tests, `benchmarks/**` | done (verified; see_app has no cap, fixed in 22) | [21](reports/21.md) |
| 20 | ["Look first" only when needed: benchmark back to 2 calls, A1 stays 3/3](tasks/20-look-first-only-when-needed.md) (regression found by 18) | 19, 18 | opus | bridge, `benchmarks/**` | done (verified; benchmark 2 calls again, A1 3/3 at 6) | [20](reports/20.md) |
| 19 | [Actions pending behind an Undo notice must not be lost](tasks/19-pending-undo-actions.md) (user asked to fix, 2026-12-06) | 12 | opus | bridge (copy first, workspace after 18), `benchmarks/real-apps/**` | done (verified; replay before/after, P1 3/3) | [19](reports/19.md) |
| 18 | [Validation: paraphrased tasks and a smaller model](tasks/18-validation.md) (final pass) | 12 | opus | `benchmarks/**` | done (verified) | [18](reports/18.md) |
| 17 | [Research: libraries and platform APIs for interactions](tasks/17-libraries-and-apis-research.md) (user asked, 2026-12-06; feeds 12) | none | opus | `research/libraries-and-apis.md` | done (verified) | [17](reports/17.md) |
| 16 | [Last interaction fixes from the real apps, then rerun](tasks/16-interaction-fixes.md) | 15 | opus | bridge, live, code-reader, `benchmarks/real-apps/**` | done (verified; 17/18 vs browser 15/18; P1 3/3; A1 run 3 failed on a `fill` timing cause outside the brief)| [16](reports/16.md) |
| 15 | [Unwire rendering for phase 1, keep the code, write the phase 2 plan](tasks/15-unwire-rendering.md) (user decision 2026-12-06) | 10b2 | opus | unwiring across packages | done (verified) | [15](reports/15.md) |
| 10b2 | [Real apps: render tasks and the final run](tasks/10b2-real-apps-final.md) | 14 | opus | `benchmarks/real-apps/**` | done (verified; interactions 16/18, render 0/9) | [10b2](reports/10b2.md) |

Issue 01 (`issues/01-workspace-and-benchmark-baseline.md`) is the first pull request; 01a and 01b together cover it.

### Waves

Resumed 2026-12-06 by the user: 08b, then 10f-r; then 09, 11, 10b2 in parallel; 13 decided after 10f-r; 12 last.

Paused by the user on 2026-12-07 after task 42: nothing runs until the user says go. Ready: 27 (release review, brief updated) and 43 (final run, brief written).


1. 01a, then 01b (done)
2. 02, 04a, 05a, 05d, 10a in parallel (disjoint paths)
3. 03 (after 02) and 06a (after 05a, 05d)
4. 04b (after 03, 04a)
5. 05b, then 06b
6. 07r and 10c early (standalone); 07 (wiring), then 08b, then 09, 11 and 10b
7. 12 last

### Open follow-ups

- Benchmark agents inherit this machine's global Claude Code setup (user CLAUDE.md, plugins, hooks). Keep it the same when comparing our rows to the baseline, or decide to run them with a clean config.
- The harness does not record the model id per run; RESULTS.md uses a one-off probe. Keeping `modelUsage` would be a change to upstream `bench.mjs`.
- Browser-row times are about half of UI SDK's published times while calls and tokens match. Compare times only within one run date.
- Benchmark `typecheck` does not cover its `e2e/` and `playwright.config.ts`.
- `benchmarks/agent/dist-agent-ui/` is a build output from 03's production test; add it to `.gitignore` when git is set up (done by 25).
- For 08b: store actions the app imports directly (for example the demo's `updateInvoice` from `data/store.ts`) are not visible to the live layer as callbacks; 08b must expose the app's own exported actions, gated as consequential.
- Quality gaps found by finished tasks, to fix before 10b runs on the real apps:
  - Code reader: a label in a sibling of the control (shadcn `FormItem > FormLabel + FormControl > Switch`) is missed, so shadcn-admin's switches have no label (05a). Also `.filter(...).map(...)` over a const list. Assigned to 06b.
  - Live layer on React 18: the ref the transform adds warns on function components without `forwardRef` (08a). The PRD says React 18 and 19. Assigned to 08b.
  - Plugin: apps whose HTML Vite does not serve (server-rendered) get no bridge; check against the three real apps (03). Assigned to 10b to report, fix if one of the three needs it.
  - Not yet exercised: native `<select>`, sliders, radio groups, comboboxes (type then pick), pagination as a closed place (02). The real apps will show which matter.
- The side panel overlays the right edge of the page (07r). The user accepted the overlay on 2026-12-05.
- User priority (2026-12-05): app interactions (operating and navigating the app) matter more than rendering. Weight remaining work and triage that way.
- Rendering is phase 2 (user, 2026-12-06; done by 15): unwired from the plugin, bridge and adapters, code kept. Plan, parked files and the patch that wires it back: `phase-2-rendering.md`.
- Gate stays as is (the user questioned a destructive flag as overcomplicating, 2026-12-05): the approver sees every changing step; no built-in "destructive" guess. Confirm marks cover what needs a person.
- Proposed for 10f (the user suggested using component names and props; waiting for go): when a control has no accessible name, name it from visible text around it (column header, placeholder, preceding text), then from the code reader (label/placeholder/name/field props, column definitions), then from the live layer (the app component that rendered it and its props). Still act on the element like a person.
- axe-core is to be removed (user, 2026-12-06: no redundant dependencies); task 12 rebuilds the readiness report from the bridge's own unnamed-control list and audits all dependencies.
- Flake (seen twice): the plugin's Playwright suite fails one test on the first run after package changes (1.3 min) and passes on rerun (25 s), likely the cold pre-bundle of the runtime. Fix in the final pass (warm-up or timeout).
- Tool descriptions (2026-12-06, 20): keep the core one-call contract ("write it straight from the task's words and send it at once; don't look first", from decisions.md); cut edge-case and app-specific lines. A fact-only description took 7-10 calls on the benchmark against 2. The user can revisit.
- Known limits to state in the README (release review): closed shadow roots and cross-origin iframes (open shadow roots and same-origin iframes are reached since task 40, 2026-12-09); canvas UIs are read through their data, not operated.
- For the release review: the tool descriptions are at 5,300 of the 5,310-character budget (31); check nothing needs to grow, or revisit the budget with numbers.
- For the release review: one bridge browser test failed once under heavy machine load and passed on rerun (twice: after 38 and after 39); and connect `webmcp.spec.ts:49` listed `see_app` once and passed on two reruns (39). Find and harden both.
- Optimization ideas go to `research/optimization-ideas.md` (task 12 measures them).
- Closed box costs 368 KB gzip loaded lazily on the first script (QuickJS asm.js 321 KB + sucrase 48 KB). WASM build is 232 KB and faster but needs `wasm-unsafe-eval`; choosing at runtime is not built.
