# 42: Act on an Undo notice in the same script; file upload wording

Model: opus. Depends on: 31. Read with: `README.md`, `_launch-notes.md`.

## Goal

Two of the last lab cases (task 31's probes). (1) A real bug from two of our own fixes meeting: task 19 waits for an "Undo" notice to close before the next changing step, so an undoable action isn't lost; but when the script's next step presses that notice's own "Undo" (or another button in it), the bridge waits until the notice is gone and the press finds nothing ("press "Undo" failed: nothing on the page is called "Undo""). (2) File upload is "partial": make sure the answer says plainly that choosing a file needs a person, and why. The user decided not to release with known failures (2026-12-07). Lighter checks: test before fix, lab probes before/after, one `bench:check`, no per-screen agent runs.

## Read

- `reports/19.md` (the pending-Undo wait), `reports/31.md`, `benchmarks/patterns/results/2026-12-07-inputs/probe-after/probe.json` (the sonner toast and react-dropzone cases), the lab screens for toasts and file upload.
- `packages/bridge/src/pending.ts`, `runner.ts`, `script.ts`.

## Owned paths

- `packages/bridge/**`, `packages/types/**`, `benchmarks/patterns/**` (results), `research/pattern-matrix.md` (new column).

## Do

1. When the next step targets a control inside the pending notice (its Undo or any of its buttons), don't wait the notice out: act on it. Keep 19's behaviour for every other next step, and keep its tests green. Test first on the lab's sonner toast screen and the bridge's undo fixture.
2. File upload: an `<input type=file>` (or a dropzone around one) answers "needs a person: choosing a file opens the system's file picker, which a page can't do for you", and the readiness report doesn't call it a gap. Test it.
3. Lab probes before and after; `pnpm bench:check` once under the `bench` lock.
4. Every suite green, listed explicitly: typecheck, unit, and the browser suites of bridge, live, box, render, vite-plugin, connect, playground (`--bypass-lock` if the user's dev server holds 5800), demo e2e, agent-benchmark e2e, cross-screen e2e. If a test fails once and passes on rerun, name it in the report.

## Done when

- The toast's Undo case passes from the task's words; file upload says "needs a person" clearly; 19's tests still pass; suites and `bench:check` green.
- Report written per `_launch-notes.md`, last line `TASK 42 COMPLETE` or `TASK 42 BLOCKED: <reason>`.
