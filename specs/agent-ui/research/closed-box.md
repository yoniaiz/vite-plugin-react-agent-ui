# Closed box: choosing the interpreter

Task 04a, 2026-12-05. This picks the interpreter for the closed box and records the evidence. It does not replace the security review by a person that `decisions.md` defers to before any release.

## The choice in three sentences

The box runs on **QuickJS compiled to asm.js** (`quickjs-emscripten-core` with `@jitl/quickjs-asmjs-mjs-release-sync`, QuickJS 2025-09-13), with **sucrase** turning JSX into calls before the code goes in. QuickJS has its own heap and its own built-ins, so nothing from the page is shared with a script; values are copied in and out, and anything else crosses as an opaque handle. It runs under `script-src 'self'` with no `unsafe-eval` and no `wasm-unsafe-eval`, and it is safe and fast enough. The cost is size: about 14 KB gzip loads with the box module, and 368 KB gzip (QuickJS 321 KB, sucrase 48 KB) loads lazily the first time a box is created.

## Candidates

Sizes are esbuild `--bundle --minify` for the browser, then `gzip -9`. Speed is one loop of 3 million iterations in Chromium (Chrome for Testing 159).

| Candidate | License | Size min / gzip | Maintenance | Language level | async/await | Under strict CSP | How host objects are reached | Known escapes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **sval** 0.6.12 | MIT | 177 KB / 44 KB (includes acorn) | Active (pushed 2026-12-05) | ES2024 | Yes | Runs | Directly. Its "sandbox" mode copies every key of the host `window` into the script's global, and all built-ins are the host's own | Not a security boundary, so none filed. In our probe every escape worked (below) |
| **SandboxJS** (`@nyariv/sandboxjs`) 0.9.7 | MIT | 99 KB / 29 KB | Active (2026-08-22) | About ES2018. No classes, no getters or setters in literals | Yes | Runs | Directly, behind a prototype allowlist and access checks on every property read and call | 17 GitHub advisories in 2026, **13 rated critical sandbox escapes**, the last four on 2026-08-22 |
| **JS-Interpreter** (Neil Fraser) | Apache-2.0 | not measured | Active on GitHub; the npm package `js-interpreter` is a third-party fork | ES5 only | No. Host async needs its own pause-and-resume API | Runs | Through its own object model; nothing is shared | None filed. Dropped on language level and speed: agents write modern JS, and transpiling to ES5 in the page needs Babel |
| **eval5** 1.4.8 | MIT | not measured | Last release 2024-08 | ES5 | No | Runs | Directly, host built-ins shared like sval | Dropped on maintenance and language level |
| **QuickJS asm.js** (`quickjs-emscripten` 0.32.0) | MIT | 35 KB / 9 KB core, plus 990 KB / 321 KB engine loaded lazily | Active (2026-07); QuickJS 2025-09-13 | ES2023: classes, generators, async/await, optional chaining | Yes | **Runs** (15 ms to start) | Only what is handed in. Separate heap; values are copied, other objects cross as opaque handles | No sandbox-escape advisories. QuickJS bugs are C memory bugs, and in asm.js or WASM they stay inside the engine's own memory, which holds no page objects |
| **QuickJS WASM** (same package) | MIT | 51 KB / 14 KB JS, plus 503 KB / 232 KB `.wasm` | Same | Same | Yes | **Blocked** without `'wasm-unsafe-eval'`; runs with it (11 ms to start) | Same | Same |
| SES / Compartments (`ses` 2.3.1) | Apache-2.0 | not measured | Active | Full | Yes | Needs `unsafe-eval` | Shared realm, hardened | Not considered further: it runs code with the browser's `eval` |
| ShadowRealm | n/a | n/a | Not shipped in browsers | | | | | Not available |

Speed for 3 million loop iterations in Chromium: QuickJS WASM 151 ms, QuickJS asm.js 252 ms, SandboxJS 3,470 ms. SandboxJS is about 14 times slower than QuickJS asm.js.

## What was tested

### The spike: the same probes on the three best candidates

sval, SandboxJS and QuickJS asm.js got the same probes in Node. "ESCAPE" means the script reached the real host.

| Probe | sval | SandboxJS | QuickJS |
| --- | --- | --- | --- |
| `fetch`, `setTimeout`, `globalThis.fetch` | ESCAPE | absent | absent |
| `window` | the host's globals | not defined | not defined |
| `({}).constructor.constructor("return this")()` | ESCAPE (host global) | sandbox global | box global |
| `(() => 0).constructor("return globalThis")()` | ESCAPE | sandbox global | box global |
| Constructor walk from a handed-in object | ESCAPE | sandbox global | box global |
| `Object.prototype.x = 1`, `Array.prototype.push = null` | **host polluted** | blocked | box only |
| Endless loop | no step budget API, hangs | stopped, but returns `undefined` silently | stopped with an error |

sval failed on every probe. Making it safe would mean writing our own guard on every property access, plus a step counter, on top of an interpreter that shares the host's built-ins. That is the design SandboxJS already has, and SandboxJS's advisory history shows how hard that design is to get right: each fix was followed by another critical escape. QuickJS avoids the whole class of problem, because a script never holds a host object.

The spike also ran in Chromium on a page served with `Content-Security-Policy: default-src 'self'; script-src 'self'`:

| | `script-src 'self'` | `script-src 'self' 'wasm-unsafe-eval'` |
| --- | --- | --- |
| Page `eval("1 + 1")` (CSP check) | blocked, `EvalError` | blocked, `EvalError` |
| QuickJS WASM | **blocked**: `CompileError: WebAssembly.instantiate() ... violates ... script-src 'self'` | runs, 11 ms |
| QuickJS asm.js | runs, 15 ms | runs, 18 ms |
| SandboxJS | runs | runs |

So the WASM build needs `'wasm-unsafe-eval'`. The asm.js build needs nothing.

### The tests kept for the chosen box

All of these are in `packages/box` and pass.

**Escape suite** (`src/escape.test.ts`, Vitest, 52 tests):

- These globals are `undefined` in the box: `window`, `self`, `document`, `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator`, `localStorage`, `sessionStorage`, `indexedDB`, `caches`, `setTimeout`, `setInterval`, `queueMicrotask`, `requestAnimationFrame`, `postMessage`, `Worker`, `importScripts`, `require`, `process`, `global`, `WebAssembly`. `globalThis` holds only the handed-in names. Cookies and `sendBeacon` cannot be reached through any global.
- Constructor and prototype walks all end at the box's own global, which has no `fetch`, `document` or `process`. The walks start from an object, an array method, an arrow, an async function, a generator, a handed-in function, a handed-in object and its `__proto__`, a value a host call returned, and a caught error. `eval` and `new Function` inside the box are QuickJS's own and reach nothing.
- A host object handed in, such as a class instance, is an opaque handle: no keys, no fields, no `constructor`, null prototype.
- Pollution: a script that sets `Object.prototype.polluted`, replaces `Array.prototype.push`, writes to `page.__proto__` and replaces `press.__proto__.call` leaves the host's prototypes unchanged. A returned `{"__proto__": ...}` becomes a plain own property on the host. A handed-in object changed by a script is unchanged on the host, because the script changed a copy.
- `import()` rejects and a static `import` is a syntax error.
- Budgets: an endless loop is stopped by the step budget, and `try/catch` cannot catch that. A loop of awaited host calls, and a script that never settles, are stopped by the time limit. A busy loop with a huge step budget is stopped by the time limit. Deep recursion stops with `InternalError: stack overflow` and the box keeps working. Runaway allocation stops with `out of memory`. A disposed box refuses to run.

**Behaviour** (`src/behaviour.test.ts`, 11 tests):

- Async host calls: a handed-in `press()` that returns a promise is awaited, so the next line runs after it. The script uses plain `await`. The call order is checked.
- A conditional task in one script ("turn off whatever is on") returns only the names it changed.
- A rejected host call can be caught in the box, or comes back as an error with its message.
- Scripts on one box run one after another.
- Errors come back with the line: a syntax error (line 2), a runtime error (line 3), an error after two awaits (line 3), a thrown `RangeError` (line 2).
- Values: plain data, `bigint`, cycles, and a returned box function the host can call.

**Components** (`src/component.test.tsx`, happy-dom, 9 tests):

- A JSX `Counter` that uses the handed-in `useState` renders on the host with `react-dom`. Its click handler runs in the box and updates the count.
- Functional state updates, a nested box component, a fragment, a keyed list, and a host component handed in (`Badge`) used as a JSX tag.
- An input's `onChange` reads `event.target.value` in the box.
- An async handler awaits a handed-in action, then updates state.
- Host children passed to a box component render inside it.
- A JSX syntax error and a runtime error while rendering come back with the line. Source without a component gets a clear message. An endless render loop is stopped by the budget.

**Real browser under strict CSP** (`browser/box.spec.ts`, Playwright, Chromium). The page is served with `default-src 'self'; script-src 'self'`. The test first checks that the header is there and that the page's own `eval` is blocked. Then, in that page, it checks: the async script with two presses, syntax and runtime errors with lines, endless loop, deep recursion, the box still working after those stops, the escape probes, and `import()`. Finally, the `Counter` component renders, Playwright clicks it twice, it reads `Clicks: 2`, and the handler ran in the box. No CSP violation is reported after the initial `eval` check.

## The API that was built

```ts
const box = await createBox({ capabilities: { press, find, useState }, budget: { steps, timeMs, memoryBytes, stackBytes } });
await box.runScript(source);          // { value } | { error: { message, line } }
box.defineComponent(source);          // { value: React component } | { error: { message, line } }
box.dispose();
```

- A script is the body of an async function: top-level `await` and `return` work.
- A component source declares one or more components. The last one whose name starts with a capital letter is returned. `export default` is allowed.
- Capabilities are plain data, functions (sync or async) and nested objects of those. A function from a capability is called without `this`.
- Defaults: 10,000 steps, 10 s, 64 MB, 128 KB of QuickJS stack. One step is one QuickJS interrupt check, which QuickJS makes about every 10,000 bytecode branches or calls. For a script the step and time budgets cover the whole run. For a component, each render or handler call gets a fresh budget.

## Known limits

- **Size.** 321 KB gzip for the engine and 48 KB for sucrase, both loaded lazily on the first `createBox`. Where a page allows `'wasm-unsafe-eval'`, the WASM build is smaller (232 KB gzip) and about 1.7 times faster. Choosing it at runtime is a follow-up, not built.
- **Host stack.** The asm.js engine recurses on the page's own JavaScript stack. With the default 128 KB QuickJS stack, deep recursion in a script stops cleanly when the box is entered with up to about 3,000 small host frames already in use, which is about 30% of Chromium's stack. Entered from deeper, the host stack overflows first. React render and event entry points are far shallower than that. If it ever happens, the box marks itself broken and refuses further work, and it never frees the corrupted engine, because freeing it aborts the whole module. In the spike, a 64 KB stack entered after 8,000 host frames hung instead of throwing, so this edge needs the security review's attention.
- **Memory release.** Box functions held by the host, such as handlers in React props, are released through `FinalizationRegistry`, so box memory is freed only after host garbage collection. A box should be disposed when its surface closes.
- **Events.** A handler receives a small copy of the event: `type`, `key`, `target.value`, `target.checked`, `target.name`, `preventDefault()` and `stopPropagation()`. Never the DOM node.
- **No timers in the box.** `setTimeout` and friends are absent by design. If generated components need them, they would be a handed-in capability (07-08).
- **Line numbers.** For a budget stop, the line is where QuickJS noticed, which can be the start of the function instead of the loop. Line numbers inside JSX are sucrase's, and sucrase keeps lines unchanged.
- **Strings and the memory limit.** A loop that builds large strings ran into the time limit before the 8 MB memory limit. It was still stopped.
- **Not reviewed by a person.** The marshalling code in `src/box.ts` is the boundary that matters most. It is about 660 lines, and it is the first thing the security review should read.

## How to reproduce

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/box test:browser
```

The spike scripts for sval, SandboxJS and the WASM build were deleted after this choice, as the brief asked. Their outputs are the tables above.
