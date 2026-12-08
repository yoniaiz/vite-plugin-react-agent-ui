# 18: Validation: paraphrased tasks and a smaller model

Model: opus. Depends on: 12. Read with: `README.md`, `_launch-notes.md`.

## Goal

Two checks for the final phase 1 summary, no product changes. (1) The 2-call result on UI SDK's benchmark was reached after reading transcripts and adjusting descriptions; show whether it holds when the task is worded differently, so it is not tuned to one prompt. (2) Show how a smaller, cheaper model does with our tools against browser tools.

## Read

- `benchmarks/agent/README.md`, `RESULTS.md`, `NOTICE.md`, `harness/bench.mjs` (the `--task` flag and `task-email-off.mjs` as the pattern for a second task), `harness/task.mjs` (`isCorrect`, the prompt).
- `benchmarks/cross-screen/README.md`, `RESULTS.md`; `benchmarks/real-apps/README.md` and the "After task 12" section of its `RESULTS.md`.

## Owned paths

- `benchmarks/**` (new task files beside the upstream ones, results, `RESULTS.md` sections). Upstream "Copied unchanged" files stay byte-identical; update `NOTICE.md` for any new file.

## Do

1. Paraphrases: write three rewordings of UI SDK's settings task, before running anything, each asking for exactly the same end state (so `isCorrect` is unchanged): one terse, one chatty with the steps in a different order, one that names things differently from the labels (for example "make Priya an administrator", "delete Tom", "the email alerts"). Write them into `benchmarks/agent/harness/task-paraphrase-*.mjs`, reusing the upstream `isCorrect`. Run each three times on the Base UI and Ark UI bridge rows (`run`), `--headless`, under the `bench` lock. Record correct, calls, tokens, cost beside the original wording.
2. Smaller model: run with `--model haiku` (record the exact model id the CLI reports): the UI SDK benchmark's Base UI rows with browser tools and with our bridge (`run`), the cross-screen benchmark both rows, and the real apps' x1 and x2 tasks with our tools (three runs each) and with browser tools on the same tasks (three runs each). Compare with the Sonnet numbers.
3. Spending limit: $6 in total.
4. Add a section "Validation, 2026-12-06" to each `RESULTS.md` you touch, and a short summary in your report: does the result hold across wordings, and does the bridge let a smaller model do what it can't with browser tools.

## Out of scope

- Any change to `packages/`, the upstream task, or the fixed real-app task set.

## Verify

```bash
cd <repo>
pnpm --filter agent-benchmark e2e
C=<scratchpad>/uisdk/benchmarks/agent
for f in harness/task.mjs harness/browser.mjs harness/tool.mjs src/settings.ts src/screens/react-base-ui.tsx src/screens/react-ark-ui.tsx index.html src/main.ts; do diff -q $C/$f benchmarks/agent/$f; done
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; done
```

## Done when

- Both checks run and written up; upstream files unchanged; clones clean.
- Report written per `_launch-notes.md`, last line `TASK 18 COMPLETE` or `TASK 18 BLOCKED: <reason>`.
