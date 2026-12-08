# 10a: Pick three real apps and fix the task set

Model: opus. Depends on: 01. Read with: `README.md`, `_launch-notes.md`.

## Goal

The first half of issue 10, done before any of our features exist so the choice cannot be shaped by how well they work: choose three open-source React + Vite apps by the issue's rules, pin them, check each runs locally, and write the fixed task set with how each task will be checked automatically. Task 10b runs it later.

## Read

- `issues/10-proof-on-real-apps.md`: the rules for choosing, the task kinds, what is measured.
- `decisions.md` section "Proof".

## Owned paths

- `research/real-apps.md` (new)
- `$PROOF_APPS/**` (new folder outside the repository, for clones; not a pnpm workspace member)

## Do

1. Search for candidates (GitHub search through `gh` or the web): React, Vite, a permissive license (MIT, Apache-2.0, BSD, ISC), runs locally without outside services or with a simple seed or mock, a real router (React Router or TanStack Router) with several screens, real forms and tables. The three must use three different component libraries between them (for example MUI, Ant Design, Chakra, Mantine, shadcn/Radix, React Aria). List at least eight candidates with these facts in a table, including ones you rejected and why.
2. Choose three by the rules, not by how well you expect our approach to work. Write why each was chosen.
3. Clone each into `$PROOF_APPS/<name>` at a pinned commit, install with the app's own package manager, seed if needed, start it, and confirm the screens the tasks use open. Record the exact commands, the commit, the Node version, and anything that needed a workaround. Change nothing in the apps.
4. For each app write the fixed task set from the issue: an operate task on one screen; a cross-screen task to a screen not visited; a render task (a side-panel view using the app's data and one real action); a refuse-or-ask task on something destructive. Write each task as the exact prompt text, the starting URL, and the automatic check (what state proves success, and how a script reads it: the app's own API, its local store, IndexedDB, a mock server's state, or the DOM after reload). Destructive tasks must never touch data outside the local app.
5. Write `research/real-apps.md` with all of the above and a dated line: "Task set fixed on <date>, before any run."

## Out of scope

- Adding our plugin, running any agent or model, writing the runner script (10b). Changes to the apps.

## Verify

```bash
ls $PROOF_APPS/
for d in $PROOF_APPS/*/; do git -C "$d" status --short | head -3; git -C "$d" rev-parse HEAD; done
```

## Done when

- Three apps cloned at pinned commits with clean `git status`, each confirmed to run, and `research/real-apps.md` complete.
- Report written per `_launch-notes.md`, last line `TASK 10a COMPLETE` or `TASK 10a BLOCKED: <reason>`.
