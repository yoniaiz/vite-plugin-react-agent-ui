# 05a: Code reader: the app map from source

Model: opus. Depends on: 01. Read with: `README.md`, `_launch-notes.md`.

## Goal

The build-time code reader in `packages/code-reader`: it reads a React project once with the TypeScript compiler, keeps the program alive for incremental updates, and produces the app map (screens, what each contains, how to reach each). Task 06a extends the same pass with the vocabulary and design facts, so design the pass and its output so a second extractor can join without a second program. Task 05b wires this into the Vite plugin and the bridge; this task has no Vite or browser code.

## Read

- `issues/05-app-map-and-navigation.md`: the spec. Yours: reading the code, the map's content, both routers, fixtures, incremental updates, "what the map cannot see". Not yours: the plugin, "see the app" as a tool, navigation, hints, the demo app, the benchmark task.
- `issues/06-see-the-design-the-app-as-vocabulary.md` "What to build": read it only so your design leaves room for it.
- `prd.md` lines 130-150 (module 6).

## Owned paths

- `packages/code-reader/**` (new package `@agent-ui/code-reader`; depends on `typescript` from the catalog)

## Do

1. API, for example `createCodeReader({ root, tsconfig?, include?, exclude? }) -> { map(): AppMap, update(changedFiles): AppMap, dispose() }`. Keep a `ts.Program` (or a `LanguageService` / builder program) alive so `update` is incremental.
2. Routers:
   - React Router v6/v7: `createBrowserRouter`/`createHashRouter`/`createMemoryRouter` route objects, `<Routes>`/`<Route>` JSX, `createRoutesFromElements`, `lazy` routes, `index` routes, nested `children`, params (`:id`), splats.
   - TanStack Router: code-based `createRootRoute`/`createRoute` trees with `getParentRoute`, and file-based `routeTree.gen.ts` plus `createFileRoute` files; lazy routes (`createLazyFileRoute`, `.lazy()`).
3. For each screen: its full path pattern, params, the component that renders it, and, following imports into the components it renders (bounded depth, record when the bound was hit): component names used, static labels and texts in markup (JSX text, `aria-label`, `label`, `title`, `placeholder`, button text), forms and controls (kind guessed from element or component name and props), headings and section titles. Keep a source location for each item.
4. How to reach a screen: its path, plus links that point to it found in other screens (`<Link to>`, `<NavLink>`, `navigate(...)`).
5. What the map cannot see, as data in the output: labels from translation calls (`t('...')`, `<Trans>`), labels from props or data, components the reader could not resolve. Make these visible so the agent treats the map as approximate.
6. Fixture projects under `packages/code-reader/fixtures/` (tiny, no install needed beyond types; type-only stubs for `react-router` and `@tanstack/react-router` are fine) covering both routers, nested routes, a param route, a lazy screen, a translated label. Vitest tests assert the map. One test edits a fixture file through `update` and asserts the map changed without recreating the reader, and measures the update time.

## Out of scope

- Vocabulary, props from types, tokens (06a). Vite plugin, virtual modules, the bridge, the demo app (05b, 05d). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
```

## Done when

- Tests for both routers, nesting, params, lazy screens, translated labels and incremental update pass; output pasted in the report.
- The report includes the `AppMap` type and one example map from a fixture.
- Report written per `_launch-notes.md`, last line `TASK 05a COMPLETE` or `TASK 05a BLOCKED: <reason>`.
