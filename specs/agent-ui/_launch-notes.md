# How agents worked on this repository

Phase 1 was built by coding agents, each given one task brief from `tasks/`, with an orchestrating agent and the user above them. This note is the set of rules every agent got. It is kept as context for future work; the machine-specific parts (toolchain paths, clone locations, port assignments of one wave) are left out.

## Read first

1. `decisions.md`. It is final unless code proves a decision wrong; then the agent says so in its report and picks the closest correct option.
2. Its brief in `tasks/`, and the reports in `reports/` of the tasks it depends on.
3. Only the files the brief names. No survey: the agent's context has to last the whole task.

## Rules

- One task per agent. Several agents may work in the same checkout at once, each inside the paths its brief owns. A brief that is wrong, or a block, is reported, not worked around.
- Git belongs to the user: no `git init`, staging, commits or pushes.
- Delete only files you created.
- Put a timeout on every network or long command. If something fights you for more than about 30 minutes, stop and report blocked.
- No global installs and no changes outside the repository, except read-only clones the brief names (the UI SDK source at the pinned commit; the real apps under `$PROOF_APPS`, see `research/real-apps.md`).
- Zero code comments, unless a WHY the code cannot show, or a notice a license requires. No AI attribution.
- No secrets in reports or docs. Name env vars, never values.
- Model calls cost money: run a benchmark only when the brief says so, within the limit it sets.
- When adding dependencies, prefer the `catalog:` versions in the root `pnpm-workspace.yaml`.
- A possible speed, size or quality improvement outside the task goes in one row of `research/optimization-ideas.md` instead of being done.
- Phase 1 is interactions only. Rendering stays unwired (`phase-2-rendering.md`).

## Shared locks

Agents in one checkout share a lockfile, `node_modules`, ports and the machine. A lock is a directory: take it with `mkdir -p specs/agent-ui/.locks && mkdir specs/agent-ui/.locks/<name>`; if it exists, retry every 30 s; `rmdir` it right after. `.locks/` is not tracked.

- `pnpm`: around every `pnpm install` or `pnpm add`.
- `bench`: around every benchmark run that calls a model.
- `decisions`: around an edit to `decisions.md` (re-read it right before editing; append under "Implementation notes").

Ports: the agent benchmark picks its own (5410+), the demo app's dev server is 5500, the real apps use 6731-6733 and 6740. Anything else an agent starts uses a free port above 6000 and is stopped when done.

## Finishing

1. Set the task's row in `README.md` to `review` or `blocked (<reason>)`. Only the orchestrator sets `done (verified)`, after checking the work.
2. Write `reports/<ID>.md`: what was built, decisions the brief didn't cover, deviations and why, follow-ups, the exact verification commands with their output tail, and `## Touched paths` (one repository-relative path per line, prefixed `A `, `M ` or `D `; generated output such as `node_modules` as one line).
3. When low on context, write `handoffs/<ID>.md` so another agent can continue.
4. The last output line is exactly `TASK <ID> COMPLETE` or `TASK <ID> BLOCKED: <one line reason>`.

## Placeholders in these files

Reports and briefs were written on one machine. Absolute paths in them, and in `benchmarks/**/results`, were replaced when the repository was prepared for open source:

| Placeholder | Means |
| --- | --- |
| `<repo>` | The repository root. |
| `$PROOF_APPS` | The folder holding the three real apps (`PROOF_APPS`; default `../agent-ui-proof-apps`, next to the repository). |
| `<scratchpad>` | An agent's temporary folder. Files said to be there were not kept unless the text says where they went. |
| `~/.claude/projects/<agent-cwd>` | The Claude Code CLI's own session folder for a benchmark agent run. |
