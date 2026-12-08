# 17: Research: libraries and platform APIs that could improve interactions

Model: opus. Depends on: none (research only). Read with: `README.md`, `_launch-notes.md`.

## Goal

The user asked for an exploration, as part of the optimizations: are there libraries, Vite or React plugins, or browser, JS, HTML and CSS APIs we are not using that would clearly improve the quality of interactions (reading the page, finding controls, acting, waiting, navigating, reading code, exposing tools to agents)? Phase 1 is interactions only. The user's rule: no redundant things, so every candidate must replace or clearly improve something specific we have, with a way to measure it. Output feeds task 12, which tests the best few.

## Read

- `decisions.md`, then `prd.md` lines 130-165 (modules), and `README.md` "Glossary".
- What we use now: `packages/*/package.json` (dependencies), and the headers of `packages/bridge/src/` (`reader.ts`, `finder.ts`, `driver.ts`, `revealer.ts`, `navigate.ts`, `naming.ts`, `screen.ts`), `packages/code-reader/src/program.ts`, `packages/live/src/`. Read only enough to know what each does and its known weaknesses.
- Known weaknesses from the reports: `reports/10b2.md`, `reports/13.md`, `reports/14.md` "Follow-ups", and `research/optimization-ideas.md`.

## Owned paths

- `research/libraries-and-apis.md` (new). Read-only everywhere else. No installs into the workspace; try things in your own scratchpad if needed.

## Do

1. Areas to cover, with these leads as a start (verify each from its source or docs, as of today; do not rely on memory):
   - Reading the page: Playwright's `ariaSnapshot` format and its injected script; browser-use and Stagehand DOM distillation; Chrome's `computedRole` / `computedLabel` (and the AOM); `checkVisibility()`, `IntersectionObserver`, `elementFromPoint` hit-testing; `aria-query`.
   - Acting and waiting: Playwright's actionability checks (visible, stable, enabled, receives events) done in the page; `document.getAnimations()`, `MutationObserver`, `scheduler.yield()`, `requestIdleCallback` for "settled"; `@testing-library/user-event` alternatives.
   - Navigation: the Navigation API vs our history entry plus `popstate`.
   - Code reading: `oxc-parser`, `oxc-resolver`, `ts-morph`, `react-docgen-typescript`; React dev `__source` / `jsxDEV` source info; LocatorJS, code-inspector-plugin, react-dev-inspector (element to file and line).
   - Exposing tools: MCP SDK, WebMCP polyfills (for example MCP-B), JSON Schema / zod tooling.
   - Other Vite and React plugins doing related things.
   - Anything else you find that fits.
2. For each candidate: what it would replace or improve in our code (file and function), the expected gain (quality, speed, size, tokens), costs (size, license, maintenance, browser support), risks, and a concrete measurement (which test or benchmark, what number should move). Reject candidates that duplicate what we have without a clear gain, and say why in one line.
3. Rank them. Mark the top five as "test in 12", with the experiment for each.

## Out of scope

- Changing any code. Rendering (phase 2). Installing into the workspace.

## Verify

```bash
test -f <repo>/specs/agent-ui/research/libraries-and-apis.md && grep -c "test in 12" <repo>/specs/agent-ui/research/libraries-and-apis.md
```

## Done when

- `research/libraries-and-apis.md` covers every area, with sources and dates, a ranked table, and the top five marked.
- Report written per `_launch-notes.md`, last line `TASK 17 COMPLETE` or `TASK 17 BLOCKED: <reason>`.
