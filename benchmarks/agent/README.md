# Agent benchmark

A copy of Vercel UI SDK's agent benchmark, React rows only, used as the baseline that this project's bridge is measured against. An agent (the Claude Code CLI) gets one task on the same project settings screen built with Base UI, Ark UI and ui-sdk, and the harness counts tool calls, text read, time, tokens and cost, and checks the saved result.

Where it came from and what was changed: [`NOTICE.md`](NOTICE.md). Their own readme: [`UPSTREAM-README.md`](UPSTREAM-README.md). Our baseline numbers: [`RESULTS.md`](RESULTS.md).

## What it needs

- The [Claude Code CLI](https://claude.com/claude-code) on `PATH`, signed in.
- Chromium for Playwright: `pnpm exec playwright install chromium`.
- `pnpm install` at the repository root.

## Run it

```sh
pnpm --filter agent-benchmark bench --framework react --runs 3 --headless --out "$PWD/benchmarks/agent/results/<date>-<name>"
```

The script runs in this folder, so give `--out` an absolute path. Without `--out`, results go to a temporary folder that the last line of output names.

Our bridge's two rows (Base UI and Ark UI with `packages/bridge`) run on their own with `--framework react-bridge`. The Base UI row with the bridge supplied only by the plugin line (`agentUI()` in `vite.config.ts`, mode `agent-ui`) runs with `--framework react-plugin`. The two rows through `run` run with `--framework react-bridge-run`. The conditional task ("in Email, turn off whatever is on") runs with `--task email-off`, and `--framework react-bridge-compare` gives it through `run` and through the steps tool on the Base UI screen. Vite 8 allows one dev server per project, so stop any other dev server of this folder first.

Results land in `<out>/results.json` (every run and the medians), with every tool call an agent made in `<out>/<run>/<screen>-<tools>/calls.jsonl`. The flags are listed in `UPSTREAM-README.md`.

If you start it from inside a Claude Code session, unset that session's environment for the command (for example `env -u CLAUDECODE -u CLAUDE_EFFORT ...`), so the agents run as they would from a plain terminal.

## Cost

Every run calls the model. By UI SDK's published figures a three-run set of the four React rows costs about $1.30.

## Check the screens

```sh
pnpm --filter agent-benchmark e2e
```

Opens each React screen by name (`?screen=react-base-ui`, `react-ark-ui`, `react-ui-sdk`) and checks it mounted, and checks that the two bridge screens (`react-base-ui-bridge`, `react-ark-ui-bridge`) hand the harness the bridge's tools. It also builds the app for production in mode `agent-ui` (into `dist-agent-ui/`), serves it with `vite preview` on port 5491, and runs the whole task on the unchanged Base UI screen through the bridge the plugin put in the build.
