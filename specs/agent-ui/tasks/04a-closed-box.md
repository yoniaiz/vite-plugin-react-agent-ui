# 04a: Closed box: choose the interpreter

Model: opus. Depends on: 01. Read with: `README.md`, `_launch-notes.md`.

## Goal

Pick the interpreter for the closed box by evaluating existing ones, and build `packages/box`: a small module that runs a script, or a small React function component written in JSX, with access only to the capabilities handed in. Issue 04b wires it to the bridge as `run`; issues 07-08 use it to run components the agent writes. This task proves the box is safe and small enough, or says plainly that it is not.

## Read

- `issues/04-run-scripts-in-a-closed-box.md`: the spec. The escape-attempt list, the CSP criterion and "no eval" are yours; the benchmark reruns and the bridge wiring are 04b's.
- `prd.md` lines 130-150 (module 5) and the "closed box is the hardest piece" note in Further Notes.
- `decisions.md` sections "How it runs" and "Deferred" (security review is deferred to the user; this task does not replace it).

## Owned paths

- `packages/box/**` (new package `@agent-ui/box`)
- `research/closed-box.md` (new)
- `decisions.md`: append one entry under "Implementation notes" (create that heading at the end if absent) with the choice and the evidence, under the `decisions` lock.

## Do

1. Shortlist candidates that interpret JS without `eval`/`new Function` (for example `sval`, Neil Fraser's JS-Interpreter, `@nyariv/sandboxjs`, `eval5`, QuickJS through `quickjs-emscripten`, and any other you find). For each: license, size (min+gzip), maintenance, ES level, async/await support, whether it needs `wasm-unsafe-eval` under CSP, how host objects are exposed, known escapes.
2. Spike the two or three best in `packages/box/` and run the same tests on each:
   - The escape suite from the issue: window, document, globalThis, network (`fetch`, `XMLHttpRequest`, `WebSocket`, `navigator.sendBeacon`), storage, cookies, timers, dynamic `import()`, `constructor`/prototype-chain walks (`({}).constructor.constructor("return this")()` and friends), polluting `Object.prototype`/`Array.prototype` of the host, an endless loop and deep recursion stopped by a step budget and a time limit.
   - Under a page served with `Content-Security-Policy: script-src 'self'` (no `unsafe-eval`, no `wasm-unsafe-eval`) in Chromium: a script runs normally. Record separately whether WASM candidates need `wasm-unsafe-eval`.
   - Async host calls: a handed-in `press()` that returns a promise is awaited so the next line runs after it; the agent does not write anything special.
   - Errors: a syntax error and a runtime error come back with the line number and a clear message.
   - A small React function component in JSX (with `useState` handed in) can be defined in the box and rendered by React on the host, its handlers running in the box. JSX may be turned into calls by a parser before interpretation (for example `sucrase` or `acorn-jsx` plus a small transform); that transform must also run without eval.
3. Choose one, write `research/closed-box.md` (candidates table, what was tested, results, the choice and why, known limits), the `decisions.md` entry, and keep only the chosen implementation in `packages/box/src/` with a small API, for example `createBox({ capabilities, budget }) -> { runScript(source), defineComponent(source) }` returning `{ value } | { error: { message, line } }`.
4. Tests: the escape suite and the behaviour tests as Vitest unit tests (`packages/box/src/*.test.ts`) and the CSP test in a real browser (a Playwright config in `packages/box/`, script `test:browser`).
5. If no candidate can be made safe or small enough, stop, write that plainly in `research/closed-box.md` with the evidence, and end `TASK 04a BLOCKED: no interpreter fits` so the decision goes back to the user.

## Out of scope

- Wiring to the bridge, `run` as a tool, approval hooks and marks, benchmark runs (04b). Rendering into the app (07).

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/box test:browser
```

## Done when

- The escape suite, CSP test, async test, error test and component test pass for the chosen interpreter; outputs pasted in the report.
- `research/closed-box.md` and the `decisions.md` entry exist.
- Report written per `_launch-notes.md`, last line `TASK 04a COMPLETE` or `TASK 04a BLOCKED: <reason>`.
