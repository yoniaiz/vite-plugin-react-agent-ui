# 06a: Code reader: vocabulary and design facts

Model: opus. Depends on: 05a, 05d. Read with: `README.md`, `_launch-notes.md`.

## Goal

Extend the code reader from 05a, in the same pass and the same live program, so it also produces the vocabulary (every component the app uses, props from types, real usage, ranking) and the design facts (tokens from CSS, an optional design document). Task 06b turns this into the "see the design" tool in the bridge and plugin; this task has no Vite or browser code, but it does produce the three answers as plain data and text, sized and searchable.

## Read

- `issues/06-see-the-design-the-app-as-vocabulary.md`: the spec. Yours: everything in "What to build" as data, plus the acceptance criteria that do not need the dev server or a production build (those two are 06b's).
- `reports/05a.md`: the reader's API, the `AppMap` type, how the pass is structured. Then the 05a source files it names.
- `apps/demo/README.md` and `reports/05d.md`: the demo app you test against (Mantine 9, own components in `apps/demo/src/components/`).
- `decisions.md` "How the agent learns the app".

## Owned paths

- `packages/code-reader/**`, `research/demo-design-answer.md`

## Do

1. Extend the single pass (no second `ts.Program`): for every JSX element in the project, resolve the component (own or from a package), and collect usage: count, the props passed with their literal values, children (which components go inside it, text), and which components appear with it. Keep a few real examples per component as source text, shortened.
2. Props from types through the type checker: name, type text, required or optional, literal-union values, callback signatures, doc comments. Handle named functions, arrow functions, `memo`, `forwardRef`, default exports, and components from packages (read their `.d.ts`; for compound components like `Card.Section` or `Table.Tr` record the member).
3. Ranking by usage count. Mark components defined in the app vs imported.
4. Design facts: CSS custom properties from the app's CSS files (name, value, file), and from the component library theme where it is declared in code if cheap; a design document (`DESIGN.md` at the project root, or an option to name one) included as rules, verbatim but capped.
5. Answers as functions on the reader, sized for an agent: `design()` the first answer (most used blocks with one real example each, tokens, rules; under 2,500 tokens, measure with a stated method such as characters/4 and with the `@anthropic-ai/tokenizer` if available offline, say which), `designSearch(words)` (match on names, props, doc comments, example text), `designDetail(name)` (all props and more examples, correct nesting for compound components from real usage). Use the same JSX form the agent will write.
6. Overrides: `include`/`exclude` globs; excluding a folder removes its components from every answer.
7. Tests on fixtures (`packages/code-reader/fixtures/`): named, arrow, memo, forwardRef, default export; literal unions; optional props; callbacks; doc comments; a package component with props; compound nesting; tokens; with and without a design document; exclude; incremental update of one component. Plus one test that runs the reader on `apps/demo` and checks the first answer lists its most used blocks with examples copied from its source and stays under the size limit. Write that demo first answer to `research/demo-design-answer.md` so people can read it, with its size, and note what a duplicate or legacy component looks like in it.

## Out of scope

- The Vite plugin, virtual modules, the bridge tool, production build, dev-server updates (06b). Changing `apps/demo` (if it needs a design document for a test, use a fixture instead).

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
```

## Done when

- The tests above pass (output pasted); `research/demo-design-answer.md` exists with the measured size.
- Report written per `_launch-notes.md` (owned paths include `research/demo-design-answer.md`), last line `TASK 06a COMPLETE` or `TASK 06a BLOCKED: <reason>`.
