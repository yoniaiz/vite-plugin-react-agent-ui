# 01: Workspace and the UI SDK benchmark baseline

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

Set up the workspace, and get Vercel UI SDK's agent benchmark running here unchanged, so that later issues have a baseline to beat.

- A pnpm workspace with empty packages for the runtime bridge, the Vite plugin and shared types, with TypeScript, a unit test runner and Playwright working.
- A copy of UI SDK's agent benchmark (harness, the React screens for Base UI, Ark UI and ui-sdk, the shared settings data and the task) taken from the commit named in `research/ui-sdk.md`. It is Apache-2.0, so keep its license notice and say where it came from.
- Run the four React rows as they are, three runs each, and record the medians next to their published numbers.

Read `research/ui-sdk.md` section 10 first. It describes the harness, the task, what is measured and how a row is added.

## Acceptance criteria

- [ ] The workspace installs, type-checks, and runs an empty test suite.
- [ ] Each React screen of the benchmark app opens by name in a browser.
- [ ] One command runs the benchmark and writes results plus every tool call an agent made.
- [ ] A results document in the benchmark folder holds our baseline medians for the four React rows beside UI SDK's published ones, with the date, the model and the source commit.
- [ ] Every baseline run is correct, or the document says which were not and why.
- [ ] The copied files carry attribution and the Apache-2.0 notice.
- [ ] A short readme says how to run the benchmark and what it needs (the Claude Code CLI signed in, and Chromium for Playwright).

## Keep in mind

- The runs use model calls. By UI SDK's figures a three-run set of these four rows is about $1.30.
- Do not change the task, the prompt or the screens. Fair comparison depends on them staying as shipped.
- Git belongs to the user: do not initialise a repository, stage or commit unless asked.

## Blocked by

None - can start immediately.

## User stories covered

63, 66
