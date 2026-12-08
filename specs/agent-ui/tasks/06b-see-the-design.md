# 06b: "See the design" in the plugin and the bridge

Model: opus. Depends on: 05b, 06a. Read with: `README.md`, `_launch-notes.md`.

## Goal

Finish issue `issues/06-see-the-design-the-app-as-vocabulary.md`: the vocabulary and design answers from 06a reach the agent as the third reading tool, from the same reader the plugin already runs for the app map (05b), current in the dev server and embedded in production builds. After this, 07 can check and render agent-written JSX against the vocabulary at runtime, so also ship the vocabulary data (props, allowed values, required props, nesting) to the page in a form 07 can use.

## Read

- `issues/06-see-the-design-the-app-as-vocabulary.md`: acceptance criteria. 06a met the data ones; yours: dev-server updates, production build, and the tool itself.
- `reports/06a.md`, `research/demo-design-answer.md`, `reports/05b.md`.
- `packages/vite-plugin/src/` (all) and the bridge files 05b names for "see the app".

## Owned paths

- `packages/vite-plugin/**`, `packages/bridge/**`, `packages/types/**`
- `packages/code-reader/**` only for small fixes the integration needs (list them)

## Do

1. Plugin: take the design answers and vocabulary from the same reader instance as the map (no second reader, no second pass); embed them in the production build; push updates in dev on file change without a restart; options `include`/`exclude` and an optional design document path pass through to the reader.
2. Bridge: the "see the design" tool (first answer, search by words, detail for one component), with a description written for this project: read the design before rendering. Pointers between the three reading tools so each first answer says how to get more.
3. Size: the vocabulary shipped to the page must not bloat the app. Load it lazily on the first call to a design tool or to rendering, not at page start; state the size of the chunk for the demo app.
4. Tests: in the dev server, editing a demo component's props updates "see the design" detail without a restart; a production build of the demo (`vite preview`) answers "see the design" first answer, search and detail correctly; excluding a folder in the plugin options removes its components from every answer.

5. Two code-reader quality gaps found earlier (05a report, "Found outside scope"), needed before the real-apps run: pair a label with its control when the label is a sibling inside the same item or field wrapper (shadcn's `FormItem > FormLabel + FormControl > Switch`, also Mantine/MUI equivalents); and list every item of `.filter(...).map(...)` over a const list as a candidate. Add fixture tests, and check shadcn-admin's notification switches now have labels (read-only, `$PROOF_APPS/shadcn-admin`).

## Out of scope

- Checking and rendering agent-written JSX (07). Changes to `apps/demo` beyond its plugin line. List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/vite-plugin test
pnpm --filter demo build && pnpm --filter demo e2e
grep -rn "agent-ui\|data-agent" apps/demo/src || echo "demo source has no agent code"
```

## Done when

- Every acceptance criterion of issue 06 is met across 06a and 06b; the report says how each was checked.
- Report written per `_launch-notes.md`, last line `TASK 06b COMPLETE` or `TASK 06b BLOCKED: <reason>`.
