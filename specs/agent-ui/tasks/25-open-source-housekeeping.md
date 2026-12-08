# 25: Open-source housekeeping: local traces, license, project files, CI

Model: opus. Depends on: 23. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user decided to open-source the project under MIT, to present the measured numbers directly, and to keep `specs/` in the repository as context for future work. Remove everything local or personal, add the files an open-source project needs, and make the benchmarks runnable on someone else's machine.

## Read

- Root `README.md`, `benchmarks/README.md`, `benchmarks/real-apps/README.md`, `benchmarks/real-apps/apps.mjs`, `benchmarks/agent/NOTICE.md`, `specs/agent-ui/README.md`.
- `grep -rl "/[U]sers/\|/private/tmp/[c]laude" . --exclude-dir=node_modules` for the full list (about 70 files).

## Owned paths

- `specs/**`, `benchmarks/**/README.md`, `benchmarks/**/RESULTS.md`, `benchmarks/**/results/**` (path scrubbing only), `benchmarks/real-apps/apps.mjs` and `run.mjs` (configurable folder only), root `README.md` (license and links only), new root files: `LICENSE`, `NOTICE`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `.gitignore`, `.github/workflows/ci.yml`.
- Not `packages/**` (tasks 24 and 26 work there now).

## Do

1. Local traces: replace absolute local paths in every file with repository-relative paths or a documented placeholder (`$PROOF_APPS`, `<scratchpad>`), keeping meaning. In JSON result files, edit string values only and check every file still parses. Make the proof-apps folder configurable everywhere (`PROOF_APPS`, default `../agent-ui-proof-apps` next to the repo) and document it. Search for anything else personal (names, emails, machine names, the employer) and remove it; the user's quoted words in `decisions.md` stay, without names.
2. `specs/`: keep all design and evidence (decisions, PRD, issues, research, task briefs, reports, phase plans, summary). Remove `specs/agent-ui/.locks/`. Rewrite `_launch-notes.md` as a short, generic "how agents worked on this repository" note (rules, locks, finishing), without machine-specific state. Add one paragraph at the top of `specs/agent-ui/README.md` saying what this folder is and how it was produced.
3. `LICENSE` (MIT, copyright "the agent-ui contributors" or a placeholder for the user to fill; say which in the report). `NOTICE`: third-party code and its licenses: the UI SDK benchmark copy (Apache-2.0, `benchmarks/agent`), QuickJS / quickjs-emscripten, sucrase, dom-accessibility-api, @testing-library/user-event, any other runtime dependency of the public packages (read their `package.json` licenses from `node_modules`).
4. `SECURITY.md`: how to report a vulnerability (a placeholder contact for the user), what is in scope (the sealed box, the gate, marks), and the current state (task 26's review).
5. `CONTRIBUTING.md` (setup, tests, the benchmark rules: no change to upstream benchmark files, task sets fixed in advance, `pnpm bench:check` after description changes), `CHANGELOG.md` (0.1.0: what phase 1 ships).
6. `.gitignore`: build and test outputs (`dist`, `test-results`, `test-output`, `playwright-report`, `benchmarks/agent/dist-agent-ui`, `.vite`, locks). Keep benchmark `results/` tracked (they are the evidence) unless their size is unreasonable; report the size.
7. `.github/workflows/ci.yml`: install, typecheck, unit tests, browser tests with Playwright's Chromium; no paid benchmark runs.
8. Root `README.md`: license section to MIT with a link; nothing else.

## Verify

```bash
cd <repo>
grep -rl "/[U]sers/\|/private/tmp/[c]laude" . --exclude-dir=node_modules --exclude-dir=.git | head
for f in $(find benchmarks -name '*.json' -path '*results*'); do node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))" || echo "BROKEN $f"; done | tail -3
ls LICENSE NOTICE SECURITY.md CONTRIBUTING.md CHANGELOG.md .github/workflows/ci.yml
```

## Done when

- No local paths remain outside `node_modules`; every JSON parses; the project files exist; the benchmarks run from a configurable folder.
- Report written per `_launch-notes.md`, last line `TASK 25 COMPLETE` or `TASK 25 BLOCKED: <reason>`.
