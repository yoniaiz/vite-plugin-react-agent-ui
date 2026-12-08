# 01b: UI SDK benchmark copy and baseline

Model: opus. Depends on: 01a. Read with: `README.md`, `_launch-notes.md`.

## Goal

UI SDK's agent benchmark runs here unchanged for its four React rows, and a results document holds our baseline medians beside their published ones. Later issues add our bridge as new rows and compare against this.

## Read

- `issues/01-workspace-and-benchmark-baseline.md`: acceptance criteria (all but the first are yours).
- `research/ui-sdk.md` section 10 (lines 130-163): harness, task, measures, published numbers, how a row is added.
- `reports/01a.md`: the workspace, catalog and base tsconfig you build on.
- In the UI SDK clone (path in `_launch-notes.md`), `benchmarks/agent/`: `README.md`, `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/main.ts`, `harness/*.mjs`. Skim the screens only to confirm they import what you install; do not edit them. Also the clone's root `LICENSE` (and `NOTICE` if present).

## Owned paths

- `benchmarks/agent/**`
- Shared, touch minimally and list it: root `pnpm-workspace.yaml` catalog (only to add an entry the benchmark needs), `pnpm-lock.yaml`, `node_modules/`.

## Do

1. Copy into `benchmarks/agent/`: `harness/` (all four files), `src/main.ts`, `src/settings.ts`, `src/styles.css`, `src/screens/react-base-ui.tsx`, `src/screens/react-ark-ui.tsx`, `src/screens/react-ui-sdk.tsx`, `index.html`, `tsconfig.json`, `vite.config.ts`, `package.json`, and their `README.md`. Not the Vue and Svelte files.
2. Make only the changes needed to run the React rows here, nothing else:
   - `package.json`: drop Vue/Svelte deps and the Vue/Svelte typecheck; `@ui-sdk/core` and `@ui-sdk/react` from `workspace:*` to exactly `0.1.0-beta.24`; keep `catalog:` refs; typecheck script becomes `tsc --noEmit`.
   - `vite.config.ts`: React plugin only.
   - `harness/bench.mjs`: `frameworks` keeps only the `react` entry, unchanged.
   - Anything else you find you must change (for example `tsconfig.json` types). Keep the task, prompt, system prompt, tool descriptions, screens and `settings.ts` byte-identical. Check with `diff` against the clone.
3. Attribution (Apache-2.0 section 4): copy the clone's `LICENSE` to `benchmarks/agent/LICENSE`; add `benchmarks/agent/NOTICE.md` stating the source repository, the commit, the date copied, and a list of every changed file with what changed; in each file you changed, add one short line at the top saying it was modified from that source (this is the one kind of comment allowed). Rename their README to `benchmarks/agent/UPSTREAM-README.md` unchanged.
4. Our `benchmarks/agent/README.md`: what this is, what it needs (Claude Code CLI signed in, Chromium for Playwright via `pnpm exec playwright install chromium`), the one command to run it, where results land, and the cost note (about $1.30 per three-run set of the four rows by their figures).
5. Show each React screen opens by name: a small Playwright test in `benchmarks/agent/e2e/screens.spec.ts` (with its own `playwright.config.ts` in `benchmarks/agent/` that starts the dev server) that opens `?screen=<name>` for the three React screens and checks `body[data-mounted]` and the "Save settings" button. Add a `pnpm --filter agent-benchmark e2e` script.
6. Run the baseline: `pnpm --filter agent-benchmark bench --framework react --runs 3 --headless --out benchmarks/agent/results/2026-12-05-baseline`. The harness launches `claude -p` itself; if it misbehaves because it is nested inside your Claude Code session (env such as `CLAUDECODE`), unset that env var for the harness command only and record it. Spending limit: at most two full three-run sets in total, including false starts. If it still fails, stop and report BLOCKED with the error.
7. `benchmarks/agent/RESULTS.md`: our medians for the four React rows beside their published ones (from `research/ui-sdk.md`), with the date, the model alias passed and the exact model id the CLI reported (from the run JSON), the Claude Code CLI version, the source commit, headless and width settings, and whether every run was correct; for any incorrect run, say which and why (read its tool calls). Keep raw results under `results/` (the harness output dir).

## Out of scope

- Our bridge, new rows, changes to the task or screens, Vue/Svelte, the language experiment. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm install --frozen-lockfile
pnpm --filter agent-benchmark typecheck
pnpm --filter agent-benchmark e2e
C=<scratchpad>/uisdk/benchmarks/agent
for f in harness/task.mjs harness/browser.mjs harness/tool.mjs src/settings.ts src/styles.css src/screens/react-base-ui.tsx src/screens/react-ark-ui.tsx src/screens/react-ui-sdk.tsx index.html src/main.ts; do diff -q $C/$f benchmarks/agent/$f; done
pnpm typecheck && pnpm test
```

## Done when

- Every Verify command passes (diffs print nothing, or each difference is listed in `NOTICE.md` with its reason).
- `results/2026-12-05-baseline/results.json` and the per-run tool-call folders exist; `RESULTS.md` is filled.
- Report written per `_launch-notes.md`, last line `TASK 01b COMPLETE` or `TASK 01b BLOCKED: <reason>`.
