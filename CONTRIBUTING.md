# Contributing

Thanks for helping. Start with the [README](README.md) for what the project is, and with [`specs/agent-ui/decisions.md`](specs/agent-ui/decisions.md) for what was decided and why. A change that goes against a decision there should say so and argue for it.

## Setup

Needs Node 24 and pnpm 11 (the version in `packageManager`; `corepack enable` picks it up).

```bash
pnpm install
pnpm exec playwright install chromium
```

## Tests

```bash
pnpm typecheck                                   # every package
pnpm test                                        # unit tests (Vitest)
pnpm -r --if-present test:browser                # browser tests of the packages (Playwright, Chromium)
pnpm --filter vite-plugin-react-agent-ui test         # the plugin's Vitest and Playwright suites
pnpm e2e                                         # root smoke test
pnpm --filter demo build && pnpm --filter demo e2e   # the demo app with the plugin (one test checks the production build)
pnpm --filter agent-benchmark e2e                # the benchmark screens and the production-build check
pnpm --filter cross-screen-benchmark e2e
```

CI runs all of these on every pull request. None of them calls a model. The one test that does (`packages/vite-plugin/test/connect/real-model.spec.ts`) is skipped unless `CONNECT_REAL_MODEL=1`.

Code style: no comments, unless they explain a why the code cannot show or a license requires them.

## Benchmarks

The benchmarks are the project's evidence, so they have rules:

- **Upstream benchmark files stay unchanged.** `benchmarks/agent` is a copy of Vercel UI SDK's agent benchmark (Apache-2.0). The files listed as "copied unchanged" in its [`NOTICE.md`](benchmarks/agent/NOTICE.md) are not edited. A change to a modified file is listed in that `NOTICE.md`.
- **Task sets are fixed in advance.** The real-apps tasks and their checks ([`specs/agent-ui/research/real-apps.md`](specs/agent-ui/research/real-apps.md)) were written before the first run. Don't change a task or a check to make a result better. A new task is added beside the old ones, with its own name, before it is run.
- **Results are kept.** Every run writes its own folder under `results/`, with every tool call. Don't delete or edit a run; report numbers from one run date and one version of the code.
- **Run `pnpm bench:check` after any change to a tool description or to what the bridge returns**, and before a release. It runs four tasks once and fails if a run is wrong or takes more calls than before. See [`benchmarks/README.md`](benchmarks/README.md).

Benchmark runs call a model through the Claude Code CLI and cost money: `pnpm bench:check` is about $0.35; a three-run set of a harness is a dollar or more. The real-apps runner needs the three apps cloned at their pinned commits into the folder `PROOF_APPS` names (default `../agent-ui-proof-apps`, next to the repository); see [`benchmarks/real-apps/README.md`](benchmarks/real-apps/README.md).

## Repository layout

| Path | What it is |
| --- | --- |
| `packages/vite-plugin` | The plugin: injects the bridge, reads the code, the readiness report, the discovery pointer, and the adapters for agent libraries (`src/connect`) |
| `packages/bridge` | The runtime in the page: the tools, finding, acting, waiting, the gate |
| `packages/box` | The sealed interpreter for `run` (QuickJS) |
| `packages/code-reader` | The build-time reader of routes, screens and components |
| `packages/live` | The light instrumentation of the app's own components (data and actions) |
| `packages/types` | Shared types |
| `packages/render`, `packages/markup` | Rendering new UI into the app: phase 2, not wired in ([plan](specs/agent-ui/phase-2-rendering.md)) |
| `apps/demo` | "Tallyhouse", a demo app (Mantine, React Router) with no agent code |
| `apps/connect-examples` | One small app per adapter |
| `benchmarks/agent` | UI SDK's agent benchmark (Apache-2.0, copied with attribution), with our rows |
| `benchmarks/cross-screen` | A task across two screens of the demo app |
| `benchmarks/real-apps` | The runner and fixed task set for the three real apps |
| `skills/agent-ui` | The skill for browser-driving agents |
| `specs/agent-ui` | Design decisions, the PRD, research, and a report for every task |

## How the build works

Inside the workspace every package runs from its TypeScript source, so tests and the demo need no build. Only `vite-plugin-react-agent-ui` is published. `pnpm build` writes its `dist/`, and `pnpm pack` points its `exports` at it (`publishConfig`). The plugin's build bundles the other packages in: its Node side into `dist/index.js` and the bridge, already pre-bundled for the page, into `dist/bridge/`.

Benchmark commands:

```bash
pnpm bench:check   # four tasks once, fails if a run is wrong or takes more calls than before (about $0.35)
pnpm --filter agent-benchmark bench --framework react-bridge-run --runs 3 --headless --out "$PWD/benchmarks/agent/results/<name>"
node benchmarks/real-apps/run.mjs --task operate,cross --tools agent --runs 3 --headless   # needs the apps cloned, see benchmarks/real-apps/README.md
```

## Releasing

A pushed tag `vX.Y.Z` runs [`.github/workflows/release.yml`](.github/workflows/release.yml): install, typecheck, unit tests, build, pack, then publish `vite-plugin-react-agent-ui` to npm with provenance through npm's trusted publishing, so no token is stored anywhere. The job stops if the tag doesn't match the package version, and skips the upload if that version is already on npm.

1. Once: on npmjs.com, the package's Settings → Trusted Publisher → GitHub Actions, with this repository and the workflow `release.yml`.
2. Set the new `version` in `packages/vite-plugin/package.json`, add its entry to [`CHANGELOG.md`](CHANGELOG.md), and merge to `main`.
3. Tag that commit and push the tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.

## Pull requests

- One change per pull request, with the tests that show it.
- Say which benchmark you ran, if any, and link its results folder.
- Security issues: open an issue.

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
