# 01a: Workspace skeleton

Model: opus. Depends on: none. Read with: `README.md`, `_launch-notes.md`.

## Goal

A pnpm workspace at the repository root with three empty packages (runtime bridge, Vite plugin, shared types), TypeScript, Vitest and Playwright working. Task 01b then drops UI SDK's benchmark into `benchmarks/agent/` and installs it with `catalog:` versions, so the root must already list `benchmarks/*` and carry the catalog below.

## Read

- `issues/01-workspace-and-benchmark-baseline.md`: the issue this half-implements (workspace bullets and the first acceptance criterion).
- `prd.md` lines 120-130: what the workspace will hold later.
- In the UI SDK clone (path in `_launch-notes.md`): `pnpm-workspace.yaml` (catalog) and `tsconfig.base.json`. The benchmark's `benchmarks/agent/tsconfig.json` extends `../../tsconfig.base.json`, so ours must make it type-check the same way.

Nothing else.

## Owned paths

- Root: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `.npmrc`, `pnpm-lock.yaml`, `node_modules/`
- `packages/**`, `e2e/**`

## Do

1. Root `package.json`: private, `"type": "module"`, `packageManager` set to the installed pnpm, `engines.node >=24`. Scripts: `typecheck` (all packages), `test` (Vitest, passes with no tests), `e2e` (Playwright).
2. `pnpm-workspace.yaml`: packages `packages/*` and `benchmarks/*`. A `catalog:` with the same versions UI SDK's catalog pins for: `@playwright/test`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `react`, `react-dom`, `typescript`, `vite`; plus `vitest` (a version that supports that Vite major) and `@types/node` (`^24`). Allow builds for `esbuild` if pnpm asks.
3. `tsconfig.base.json` modelled on UI SDK's (strict, ESNext modules, bundler resolution, `jsx: react-jsx`), so `benchmarks/agent/tsconfig.json` can extend it unchanged.
4. Three packages, each with `package.json` (private for now, `"type": "module"`, `exports` pointing at `src/index.ts`), `tsconfig.json` extending the base, and a `src/index.ts` with a single `export {}`:
   - `packages/bridge` named `@agent-ui/bridge`
   - `packages/vite-plugin` named `@agent-ui/vite-plugin` (peer dep `vite` from the catalog)
   - `packages/types` named `@agent-ui/types`
   The `@agent-ui` scope is a placeholder; the real name is deferred (`decisions.md`). Say so in the report.
5. `vitest.config.ts` at the root covering `packages/*` with `passWithNoTests`.
6. `playwright.config.ts` at the root running `e2e/`, Chromium only, headless. One smoke test `e2e/smoke.spec.ts` that loads a `data:` URL page and checks its heading. This proves Playwright and Chromium work.
7. `.gitignore` for the usual build outputs only: `node_modules`, `dist`, `test-results`, `playwright-report`. Benchmark results are 01b's call.
8. `pnpm install`, then `pnpm exec playwright install chromium`.

## Out of scope

- Any real code in the packages, a demo app, the benchmark, CI config, lint/format tooling, git init. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm e2e
```

## Done when

- All four commands pass; paste their output tails in the report.
- Report written per `_launch-notes.md`, last line `TASK 01a COMPLETE` or `TASK 01a BLOCKED: <reason>`.
