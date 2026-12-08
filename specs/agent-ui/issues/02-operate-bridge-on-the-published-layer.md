# 02: Operate bridge on the published layer, proven on the benchmark

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

The first proof: an agent bridge that needs no special components, measured on UI SDK's own benchmark on the Base UI and Ark UI screens.

The bridge runs in the page and works from what the page already publishes for assistive technology: roles, names and states. An agent hands it a whole task as an ordered list of steps and gets back what changed.

End to end:

- **Finding by words.** A step names a control by its label, the text on its row, its kind, or a place followed by a name such as "Email > Deploy failures". Matching is on whole words and ignores case and accents. A name that fits more than one control is refused, and the error lists each candidate.
- **Reaching hidden things.** When the name is not on the page, the bridge opens closed places in turn, sections before tabs, with a bounded number of tries, looks, and goes back. If exactly one place holds the name it opens that place and runs the step there. If none does, the error lists what the closed places hold. Pressing a named item on a row opens that row's menu first; pressing a button of a dialog finds the open dialog.
- **Acting like a person.** Typing into a field, choosing an option by its label, switching a toggle on or off, pressing a button or menu item. The component library's own behaviour runs.
- **Verifying.** A step fails unless its change took. An `expect` step checks a value and changes nothing. The call stops at the first failing step, says the earlier steps stay done, and says how to resend the rest.
- **The result.** Per-step changes, what appeared, what is still open, and the value of every control that was touched, so no second call is needed to check.
- **Seeing.** A small "see the screen" answer listing controls with name, kind, state and row text, capped, with a count of what was left out; and a way to find controls by text.
- **Connection.** A plain JavaScript API on the page that the benchmark harness can call, with our own tool names, descriptions and input schemas.

Then add two rows to the benchmark, "Base UI + our bridge" and "Ark UI + our bridge", and run them.

Read `research/ui-sdk.md` sections 3 to 6 and 11 first. Section 11 lists what the Base UI screen needs from a bridge.

## Acceptance criteria

- [ ] Both new rows are correct in three of three runs.
- [ ] Median tool calls are three or fewer on both rows (the target is two: one call for the task, one `done`).
- [ ] Median tokens are within 1.5 times, and median time within 2 times, of the ui-sdk bridge row measured in issue 01.
- [ ] The Base UI and Ark UI screen files are unchanged.
- [ ] Browser tests cover: finding by label, by row text, by kind and by section path; refusing an ambiguous name with candidates; reaching a control behind a closed tab, a closed accordion section, a closed menu and an open dialog; typing, choosing an option, toggling, pressing; `expect`; a step whose change did not take; the message for a name that is nowhere.
- [ ] Password, card and one-time-code fields read as redacted in everything the bridge returns.
- [ ] The results document from issue 01 gains the two rows, with date, model and commit.
- [ ] The tool descriptions are written for this project, not copied from UI SDK.

## Keep in mind

- Prefer standard libraries for computing accessible names and for simulating input over writing new ones.
- Test through tasks on real screens in a real browser, asserting what the app saved. The boundaries between finding, acting and revealing will move.
- If a library ignores simulated input for some control, record which and why in the results document. That is a finding, not a failure to hide.
- This issue does not need the Vite plugin or the closed box. Load the bridge in the benchmark app directly.

## Blocked by

- 01

## User stories covered

3, 25, 37, 38, 39, 40, 41, 42, 63

## Implementation notes

- Tools: `operate` (the steps), `see_screen`, `find`. The bridge's modules live in `packages/bridge/src/`: `reader.ts` (control reader), `finder.ts` (finding by words), `driver.ts` (acting and settling), `revealer.ts` (closed places and row menus), `runner.ts` (task runner and result), `screen.ts` (see the screen, find), `tools.ts` (descriptions and schemas), `index.ts` (connection).
- Added rules from the benchmark transcripts, recorded in `decisions.md`: places can be named across nested places, `choose` on a row with a menu presses the matching item, and "Confirm" in a modal presses its one button that isn't a way out.
- Results: `benchmarks/agent/RESULTS.md`, "Our bridge on Base UI and Ark UI". Report: `specs/agent-ui/reports/02.md`.
