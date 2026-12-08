# 04: `run`: scripts in a closed box

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

The single doing tool. Instead of a fixed list of steps, the agent sends a short script, and it runs inside a closed box: an interpreter that can reach only what it is handed.

- **What the script can reach.** The operating abilities from issue 02 (find by words, set, choose, toggle, press, expect) and the reading abilities (see the screen, find). Nothing else: no network, no session, no storage, no access to the page or to browser globals.
- **How it reads.** Like ordinary browser test code. Calls that act wait for the page to settle before the next line runs, without the agent writing anything special for that.
- **What it adds over steps.** Conditions and loops in one call, and computing over what it read inside the page so only the result comes back.
- **What comes back.** The same verification result as a list of steps, plus the script's own return value. A mistake in the script comes back as a clear message with the line.
- **Limits.** A step budget and a time limit stop a runaway script. Every consequential action still goes through the approval hook and the marks from issue 03.
- **No `eval`.** It must work under a strict content security policy.

Choose the interpreter by evaluating existing ones first. Reuse one if it fits; write down the candidates, what was tested and why the choice was made, in `decisions.md`.

Then re-run the two benchmark rows through `run`, and add a second task that needs a condition, "in Email, turn off whatever is on", to show it done in one call.

## Acceptance criteria

- [ ] Both benchmark rows are correct in three of three runs when the agent uses `run`, with tool calls, tokens and time recorded beside the steps-list results.
- [ ] The conditional task is done correctly in one `run` call plus `done`. The same task through the steps list is recorded for comparison.
- [ ] A suite of escape attempts passes: reaching the window, the document, the network, storage, timers, dynamic import; walking constructor and prototype chains; polluting shared prototypes; an endless loop stopped by the budget.
- [ ] A page with a strict content security policy that forbids `eval` runs scripts normally.
- [ ] A confirm-marked action inside a script is refused or asked exactly as it is from a list of steps.
- [ ] A script error returns a message naming the line and what was wrong.
- [ ] The interpreter choice and the evidence for it are recorded in `decisions.md`.

## Keep in mind

- The box will also run components the agent writes, in issues 07 and 08. Choose with that in mind: the same interpreter should be able to run a small React function component.
- If no interpreter can be made safe or small enough, say so plainly and stop: the fallback is the steps list, and the decision goes back to the user.
- A security review by a person is required before any release. This issue does not replace it.

## Blocked by

- 03

## User stories covered

20, 22, 37, 43, 44

## Implementation notes

- 04b (2026-12-05): the agent is offered `run`, `see_screen` and `find`. `operate` stays callable as the fallback (`bridge.operate`, `call("operate")`, and the exported `stepsTools` list) but is not in the default list or in WebMCP. Recorded in `decisions.md`.
- A script reaches the page through `fill`, `choose`, `toggle`, `press`, `expect`, `see` and `find`. Each acting call is one step of the steps list's own code, so marks, the approval hook, undo and subscribe behave the same. `find` and `see` return data, so a condition is decided in the page.
- Budgets: 100 page calls, 60 s not counting waits for a person, plus the box's step budget. The box gained `pauseClock` and an abort signal for this.
- On the conditional task, `run` took one call plus `done` in two of three runs of the final set (median 2); one run saved in a second `run`. See `benchmarks/agent/RESULTS.md`.
