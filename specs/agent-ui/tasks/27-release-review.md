# 27: Final release-quality review

Model: opus. Depends on: everything through task 42. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user wants the project at "open source published library quality" before it goes public. Review everything a newcomer and a maintainer would see, as a strict reviewer who did not build it: fix what is small and clear, and list what is not, ranked. Phase 1 only (rendering is unwired on purpose).

## Read

- Root `README.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `LICENSE`, `NOTICE`, `.github/workflows/ci.yml`.
- `reports/24.md`, `reports/25.md`, `reports/26.md`, `research/security-review.md`, `specs/agent-ui/phase-1-summary.md`.
- The public packages' source and READMEs (`packages/vite-plugin`, `packages/connect`, and whatever 24 made public), their `package.json`.

## Owned paths

- Everything, for small clear fixes only (docs wording, a wrong example, a missing export, a type that leaks internals, a misleading error message). Anything bigger goes in the report, not in code.

## Order (the user wants this finished fast, 2026-12-07)

1. **Code first.** Do the "Must fix" items below, harden the two flaky tests (one bridge browser test that fails under heavy machine load, find which by running the bridge suite with `--repeat-each=3`; and connect `webmcp.spec.ts:49`), and any other code fix you find in a first quick pass of the public API. Run every suite. Then record the code hash (`find packages/*/src -type f | sort | xargs shasum | shasum`) and send `hc send <orchestrator> "27 code frozen <hash>"`. The orchestrator then starts the final measuring run on that code.
2. **Then docs and the newcomer path, with no more code changes.** If you find a code problem now, write it down as a blocker or follow-up instead of changing code (a change would invalidate the final run). Tiny doc-only fixes are fine.
3. **Last, the numbers.** When the orchestrator sends you the final run's results (`reports/43.md`), put them into the root `README.md` and `specs/agent-ui/phase-1-summary.md`, replacing older numbers, with the code hash and date. Then finish.

## Must fix (found by 24)

- `packages/connect/src/index.ts` declares `Window.agentUI?: unknown` and `packages/vite-plugin/src/client.ts` declares `Window.agentUI?: Bridge`: an app importing both gets TS2717 (or `unknown` under `skipLibCheck`). One declaration, owned by one package, with the bridge's type; test it in the fresh outside app that imports both.

- The approval request for `act` shows at most 200 characters of the arguments (`research/security-review.md`, Accepted risks, first item): a script can hide the harmful part after the cut. The approver must see the whole request, or be told plainly that it was cut and get the full value; add the field to `ApprovalRequest` and a test.

- README "Limits": state that elements inside shadow roots (web components) and iframes are not reachable in 0.1 (the user dropped that wave on 2026-12-07), and that canvas UIs are read through their data, not operated.

## Do

1. Install and use it as a newcomer: follow the root `README.md` from a fresh app outside the repository with the packed tarballs (as 24 did); every snippet in every README must work as written. Fix the docs or the code where it doesn't.
2. Public API review: names, options, types, error messages, defaults; what is exported that shouldn't be; consistency between README, types and behaviour. `window.agentUI` and each adapter.
3. Code quality across packages: dead code, leftover phase-2 wiring, duplicated logic, console noise in production, comments the code can't show (the repository rule: no comments except a why), TODOs, unhandled promise rejections, error handling.
4. Docs truth: every number in `README.md` and `phase-1-summary.md` comes from the final run (`reports/43.md`); every link resolves; no local paths. The README's Results cover the waves (selects, tables, dates, unrendered, menus, inputs) with the pattern lab's final matrix, and its Limits list shadow DOM and web components, iframes, CSS-only hover, file pickers, canvas, and the in-page input limits (popups, clipboard, isTrusted).
5. Packaging: tarball contents, `peerDependencies`, `engines`, licenses in `NOTICE` match `node_modules`, CI workflow runs the same commands as `CONTRIBUTING.md`.
6. Run the full suite in step 1. No `bench:check` (the final run covers it).
7. Report: what you fixed (each with the file), and a ranked list of what remains, each marked blocker / should-fix / nice-to-have for a 0.1.0 release.

## Verify

```bash
cd <repo>
pnpm build && pnpm typecheck && pnpm test
pnpm --filter @agent-ui/box test:browser && pnpm --filter @agent-ui/bridge test:browser && pnpm --filter @agent-ui/live test:browser && pnpm --filter @agent-ui/vite-plugin test && pnpm --filter @agent-ui/connect test:browser
pnpm --filter demo build && pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e && pnpm --filter cross-screen-benchmark e2e
pnpm bench:check
```

## Done when

- The newcomer path works end to end from tarballs; small issues fixed; the ranked list written; `bench:check` passes.
- Report written per `_launch-notes.md`, last line `TASK 27 COMPLETE` or `TASK 27 BLOCKED: <reason>`.
