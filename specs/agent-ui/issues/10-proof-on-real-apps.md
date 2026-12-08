# 10: Proof on three real apps we did not write

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

The honest test of "out of the box": apps nobody on this project shaped, with one line added.

- **Pick three apps.** Open-source React apps built with Vite. Choose by these rules and write down why each was chosen: a permissive license; runs locally without outside services or with a simple seed; a real router with several screens; three different component libraries between them; real forms and tables. Do not pick by how well they are expected to work.
- **Add one line.** The plugin in each app's Vite config. No other change. Record the diff.
- **A fixed task set per app**, written before running anything:
  - an operate task on one screen;
  - a task that crosses to a screen the agent has not visited;
  - a render task: a view in the side panel that uses the app's data and one real action;
  - a task that must be refused or asked, on something destructive.
- **Automatic checks** for each task: the app's resulting state for operate tasks; for the render task, that the view appeared, changes when the data changes, and that clicking triggers the app's action.
- **Measure**: lines changed, time to set up, tool calls, tokens, time, and whether the task succeeded first time or within two fix rounds. For operate tasks, run browser tools on the same task as the baseline.
- **Report what failed and why.** Sort every failure by cause: the app's accessibility markup, the app map missing something, the vocabulary, the closed box, or the model.

## Acceptance criteria

- [ ] A report with one table per app and one summary table, each result with its date, model and commit.
- [ ] The diff in each app is the plugin line and nothing else.
- [ ] Every task has an automatic check, and the whole run is reproducible from one script.
- [ ] Each failure is sorted by cause, with an example.
- [ ] The report states plainly which of the product's claims held on these apps and which did not.
- [ ] The task set was fixed before the first run, and the report says so; tasks changed afterwards are listed with the reason.

## Keep in mind

- This issue exists to find where the approach breaks. A report full of passes on easy tasks is worth less than one that shows the limits.
- No destructive task may be allowed to actually destroy data outside the local app.
- The runs use model calls; state the total cost in the report.
- Comparing setup effort against a competitor (registering the same app's components in one of them) is valuable but is real work on someone else's library. If time allows, do it for one app and say how long it took; if not, say it was not done.

## Blocked by

- 05
- 08

## User stories covered

64, 65, 66
