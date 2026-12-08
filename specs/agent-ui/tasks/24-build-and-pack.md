# 24: Build the packages and prove the one line from a packed install

Model: opus. Depends on: 23. Read with: `README.md`, `_launch-notes.md`.

## Goal

The user decided to open-source the project (license MIT). Today every package exports its TypeScript source (`exports: ./src/index.ts`), which only works inside this workspace (10b1 noted Node won't strip types under `node_modules`). Make the published packages real: built output, correct `package.json` metadata, and proof that an app outside this repository gets a working bridge from `pnpm add -D` plus the one line.

## Read

- Root `README.md` (what the public packages and their APIs are), `packages/*/package.json`, `tsconfig.base.json`.
- `packages/vite-plugin/src/index.ts`, `bundle.ts`, `core.ts`, `runtime.ts` (how the bridge is pre-bundled and served into the app), `reports/10fb.md` on the pre-bundle.
- `packages/connect/package.json` (sub-path exports per adapter).

## Owned paths

- `packages/*/package.json`, `packages/*/tsconfig*.json`, build configs you add (`packages/*/tsup.config.ts` or similar), root `package.json` (a `build` script), `pnpm-workspace.yaml` (catalog entries only).
- Source changes only where a build needs them (for example a path the plugin resolves at runtime from `src/` that must point at `dist/`); list each one.
- Not `packages/box/src`, `packages/bridge/src/gate.ts` or tests other than packaging tests: task 26 works there now.

## Do

1. Decide which packages are public: `@agent-ui/vite-plugin` and `@agent-ui/connect` surely; the plugin's runtime dependencies (`bridge`, `box`, `code-reader`, `live`, `types`) either public or bundled into the plugin; `render` and `markup` (phase 2) stay private. Choose the simplest that works and say why.
2. A build for each public package (ESM, `.d.ts`, sourcemaps; tsup or `tsc`, the smallest that works), `exports` and `types` pointing at `dist/`, `files`, `sideEffects`, `peerDependencies` (`vite`, `react`, each adapter's library as an optional peer), `engines`, `description`, `keywords`, `license: "MIT"`, `repository` placeholder. Remove `private` from public packages only. Version `0.1.0`.
3. Keep the workspace working: tests and the demo still run on the workspace (from source or from `dist/` after `pnpm build`, whichever is simpler; document it in the root `README.md` "Development" section, a minimal edit).
4. The real test: `pnpm build`, `pnpm pack` each public package, create a fresh Vite React app outside the repository (in your scratchpad, from `create-vite`), install the tarballs, add the one line, and in Playwright: `window.agentUI.tools` lists the four tools; a `run` that fills a field and presses a button works; `see_app` lists the app's screens (add React Router with two screens); a production build works. Also install the connect tarball and import each adapter entry. Record exact commands and output in your report.
5. Pack size per package (`pnpm pack --dry-run` file list and size); nothing unexpected in the tarballs (no tests, fixtures, results).

## Verify

```bash
cd <repo>
pnpm build && pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser && pnpm --filter @agent-ui/vite-plugin test
pnpm --filter demo build && pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e
```

## Done when

- Public packages build and pack; the fresh outside app works from tarballs in dev and production; all suites green.
- Report written per `_launch-notes.md`, last line `TASK 24 COMPLETE` or `TASK 24 BLOCKED: <reason>`.
