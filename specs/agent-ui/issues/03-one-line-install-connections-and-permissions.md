# 03: One-line install, agent connections and permissions

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

Turn the bridge from issue 02 into something a developer gets by adding one line to their Vite config, with the safety controls an app owner needs.

- **The plugin.** A Vite plugin that puts the bridge into the app automatically. No import or provider in the app's source. One flag turns it off. It works in the dev server and in a minified production build.
- **Connections.** The plain JavaScript API from issue 02, and registration through WebMCP where the browser has it and nothing where it does not. Reading tools are flagged read-only, the doing tool as consequential, and everything as carrying untrusted page content. Registering for a browser's own agent requires an approval function.
- **Approval hook.** One function that sees every step before it runs and answers yes, no, or a promise of either. A timeout after which the step fails, and a signal so the app can close its own prompt. Stopping a turn ends any wait.
- **Marks.** Three attributes an app can put on an element, covering it and everything inside it: confirm (a person must make or approve this, with a sentence saying what it does), secret (may be filled, never read) and hidden (never seen). A confirm-marked step fails with "needs a person" when there is no approval hook. A closed place inside a confirm mark stays closed while the bridge is searching.
- **Observing and taking back.** An app can subscribe to every change the agent makes. The agent's last call can be undone where the controls still exist, restoring the previous values. A preview reports which controls a list of steps would touch and their current values, without acting.
- **Data, not instructions.** Every tool description that returns page content says so.

Then switch the benchmark's Base UI row from loading the bridge by hand to getting it from the plugin line, and confirm the numbers hold.

Read `research/ui-sdk.md` sections 7 to 9 first.

## Acceptance criteria

- [ ] The benchmark's Base UI row runs with the bridge supplied only by the plugin line, with no change to the screen file, and stays correct with the same call count.
- [ ] A production build of the benchmark app contains a working bridge.
- [ ] With the off flag set, nothing from the bridge is in the build.
- [ ] WebMCP registration is verified against the browser API, or a faithful stand-in for it, including that registration without an approval function is refused.
- [ ] Tests cover the approval hook: allowed, refused, asked and answered, timed out, and stopped by the caller.
- [ ] Tests cover each mark: a confirm-marked press refused then run once approved, with the sentence passed to the hook; a secret field filled but never returned; a hidden region absent from every answer.
- [ ] Tests cover subscribe, undo of the last call for text, choice and toggle changes, and preview.
- [ ] The bridge adds no measurable work to a page that no agent is using; state how this was checked.

## Keep in mind

- Check the current WebMCP specification for the property the API lives on. `research/landscape.md` notes two spellings seen.
- The mark names can follow UI SDK's, since developers may already know them.

## Blocked by

- 02

## User stories covered

1, 5, 13, 14, 15, 16, 17, 18, 19, 23, 24, 27, 36, 58, 59, 61, 62

## Implementation notes

Added 2026-12-05 by task 03. Details and reasons are in `decisions.md` (Implementation notes, items marked 03) and `reports/03.md`.

- The plugin injects a module script into the page head (`/@agent-ui/runtime`), which puts the bridge on `window.agentUI`. Apps whose HTML Vite does not serve get nothing yet.
- The approval function is given at runtime: `window.agentUI.setApprover(fn)`, or through the optional import `@agent-ui/vite-plugin/client`. Plugin options are `enabled`, `timeout` and `webmcp`.
- WebMCP lives on `document.modelContext` (CG draft of 4 December 2026). The tools register when an approval function is set.
- The hook is asked about every step except `expect`.
- Undo and preview are JavaScript API methods for the app, not agent tools. Undo finds a control again behind a tab when it was unmounted.
- The bridge loads its working part on the first call: about 2.6 KB gzip up front and 61 KB gzip on first use.
