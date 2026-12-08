# 12: Optimization experiments

Model: opus. Depends on: 16, 17, 11 (everything else measured first, so each idea is compared against the "Phase 1 final" numbers in `benchmarks/real-apps/RESULTS.md`). Read with: `README.md`, `_launch-notes.md`.

## Goal

Review the optimization ideas collected during the work, choose the few that are really worth testing, test only those, and keep only what measurably improves time, size, cost or correctness and stays simple. Added by the user on 2026-12-05: "if they really improve times and results and simple then why not?" The user also said not every idea needs testing: review them and decide which are really good.

## Read

- `research/optimization-ideas.md`: the ideas, where each came from, how to measure it.
- `research/libraries-and-apis.md` (task 17): libraries and platform APIs, with its top five marked "test in 12". Treat them as ideas on the same list.
- `benchmarks/agent/RESULTS.md`, `benchmarks/cross-screen/RESULTS.md`, `benchmarks/real-apps/RESULTS.md`: the numbers to beat.
- The reports of the tasks each idea came from.

## Owned paths

- Whatever each idea touches, one idea at a time; list them in the report. `research/optimization-results.md` (new).

## Do

1. Triage first, before building anything: for every idea, estimate the likely gain against the final numbers (is the thing it speeds up actually a meaningful share of time, size, cost or failures?), how small the change is, and what testing it costs. Be smart about the list, not literal: merge ideas that are about the same thing into one experiment, and if reading them suggests a better or simpler idea, add it and test it instead. The user's priority is app interactions (operating and navigating the app) over rendering, so favour ideas that make those faster, cheaper or more reliable. Choose a short list, about five, that are likely to give a clear gain for a small change. Skip the rest with a one-line reason each (for example "saves 2 ms of a 9 s task"). Write the triage table to `research/optimization-results.md` and send the short list with `hc send` to the orchestrator before starting, then continue without waiting.
2. For each chosen idea: write the hypothesis and the measure, build the smallest version, measure with and without (three runs for anything with a model; spending limit $8 for the whole task, including the final rerun, under the `bench` lock), and decide.
3. Keep an idea only if the gain is clear beyond run-to-run noise and the change is small and easy to explain. Otherwise revert it completely and record the numbers anyway.
4. Add before, after, decision and why for each tested idea to `research/optimization-results.md`. Append kept ones to `decisions.md` under the `decisions` lock.
5. Last, after all kept changes are in (the decided fixes and simplifications too), rerun the real apps' interaction set once more (x1, x2 three runs each, x4 once) and add the numbers to `benchmarks/real-apps/RESULTS.md` under a section "After task 12".

## Interaction fixes first (decided)

Found by task 16 (`reports/16.md`, "Found outside scope"); phase 1 is interactions only:

1. A fill on a field that changes its value on blur (Actual's date reverts on blur) must check the value after the field loses focus, so a wrong value fails the step before a save runs. Browser test on a fixture that reformats or reverts on blur.
2. `go("Posters")` on Posters Galore lands on `/invoices`, costing a call in every P2 run: fix how `go` matches a screen name (exact name or path segment before partial matches). Browser test.

## Simplifications (do these, they are decided)

The user said on 2026-12-06: "lets not add redundant not needed things".

1. **Readiness report without axe-core.** Build the agent-readiness report (10f-b, `research/agent-readiness.md`) from the bridge's own list of controls it could not name, mapped to source locations by the code reader, and remove `axe-core` and its custom rule. Keep `oxlint` only if, on the three real apps and the demo, it finds a gap the bridge's list misses that matters to an agent (for example a clickable `div` with no role); otherwise remove it too. Before and after: findings per app, dependencies, dev-server cost.
2. **Redundancy audit.** Go through every package's dependencies and the code across packages: for each dependency, what uses it and whether code we already have does the same; for overlapping code (two parsers, two name computations, duplicated helpers), keep one. Remove what is redundant, keep every suite green, and list each removal with the reason in `research/optimization-results.md`. Do not remove anything a test or an acceptance criterion needs.

## Out of scope

- New features. A new optimization idea is in scope: add it to the list, say why it beats the ones it replaces, and test it.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
```

## Done when

- Every idea is triaged; the chosen ones are measured and decided; all suites still pass.
- Report written per `_launch-notes.md`, last line `TASK 12 COMPLETE` or `TASK 12 BLOCKED: <reason>`.
