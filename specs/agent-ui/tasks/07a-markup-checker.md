# 07a: Markup reader and checker

Model: opus. Depends on: 06a. Read with: `README.md`, `_launch-notes.md`.

## Goal

Module 8 of the PRD, built ahead of the rest of issue 07 so 07 can start from it: turn JSX markup the agent wrote into a tree and check it against the vocabulary the code reader produces, with compiler-style messages the agent can act on. Pure TypeScript, no React rendering and no browser; it runs in the page later, so it must run without `eval` and stay small.

## Read

- `issues/07-render-into-the-side-panel.md`: "Writing", "Checking", and the acceptance criterion about mistake classes.
- `packages/code-reader/src/types.ts` lines 200-290 (`PropInfo`, `PropUsage`, `VocabularyComponent`, `Vocabulary`): the data you check against.
- `research/demo-design-answer.md`: the form the agent reads, which is the form it writes.
- `research/closed-box.md` sections on JSX (grep `sucrase`): the box already turns JSX into calls with sucrase. Use the same parser family if it gives you positions, so the language layer stays one thing; if you need a different parser, say why.
- `decisions.md` "The language" (JSX is the working choice, the language is a replaceable layer).

## Owned paths

- `packages/markup/**` (new package `@agent-ui/markup`)

## Do

1. A narrow interface the language could be swapped behind, for example `parseMarkup(source) -> { tree } | { errors }` and `checkMarkup(tree, vocabulary) -> { ok: true } | { errors: CheckError[] }`, each error with `line`, `column`, a kind, and a message written for an agent.
2. Accept what agents write: elements, fragments, expressions in braces, text, `.map` over data, conditionals, small function components defined in the same source (their names are local and valid), compound members (`Card.Section`, `Table.Tr`), intrinsic HTML elements (allowed, checked only for obviously wrong attributes such as `class`).
3. Checks against the vocabulary, with messages:
   - unknown component: name the nearest real ones (edit distance and shared words) and how to look it up (`designSearch`);
   - unknown prop: name the component's real props closest to it;
   - value not in a literal union: list the allowed values;
   - missing required prop: name it and show its type;
   - wrong nesting where real usage is clear (a child that never appears inside that parent in the app): a warning, not an error, with what usually goes inside.
4. Tests (Vitest, `packages/markup/src/*.test.ts`) with a vocabulary built by running the code reader on `apps/demo` once in the test setup, plus small hand-written vocabularies: each error class with its exact message text; a correct summary card made of the demo's own components passes; a local function component passes; errors carry correct lines.
5. A size check: the package bundled for the browser (esbuild, minify, gzip), stated in the report.

## Out of scope

- Rendering, the side panel, the frame, the box wiring (07). Changes to `packages/code-reader` (if the vocabulary lacks something you need, list it under `## Found outside scope`).

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm exec vitest run packages/markup
```

## Done when

- The tests above pass (output pasted), and each message text is in the report.
- Report written per `_launch-notes.md`, last line `TASK 07a COMPLETE` or `TASK 07a BLOCKED: <reason>`.
