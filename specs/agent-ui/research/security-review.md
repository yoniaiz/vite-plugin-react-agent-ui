# Security review and stress test

Task 26, 2026-12-06. This is an adversarial pass by an agent, not the review by a person that `decisions.md` defers to before release. The last section lists what that person should still read.

## Threat model

What we defend against:

1. **A tricked agent.** Text on a page (a row, a comment, a product name) talks the agent into sending a malicious `run` script. The script runs in the closed box with only the bridge's page calls (`fill`, `choose`, `toggle`, `press`, `expect`, `go`, `see`, `find`) and, with the live layer, `data`, `actions` and `act`. The goal of the attacker is to act without the person where a mark asks for one, to read what is marked secret or hidden, to reach page objects or the network, or to freeze or break the page.
2. **A browser agent through WebMCP.** It is not an agent the app wrote. Every step it asks for must go to the app's approval function.

What we do not defend against, by design:

- **A hostile script already running on the page.** It shares the page's origin, so it can click, read the DOM and the React tree, and call `fetch` itself. `window.agentUI` gives it nothing it lacks: it can call the tools as `source: "page"`, set or replace the approval function, and subscribe to changes. Those are the same powers the app has. Pages that load third-party scripts already trust them with everything.
- **The app's own approval function.** Only `true` counts as yes. What the function shows the person and how it decides is the app's code.

## Results

Result words: **fixed now** (a real problem, fixed, with a test that failed before and passes now), **blocked by a test that exists**, **blocked by design** (the attack has nothing to work with), **accepted** (a limit we keep, with the reason).

### Box: values passed in and out

| Attack | Result | Evidence |
| --- | --- | --- |
| Return a sparse array, `list.length = 2 ** 32 - 1` | **Fixed now.** Before: the host copied it item by item outside every budget, which froze the page for 17–19 s, then leaked handles, and `dispose()` aborted the whole QuickJS module (`Assertion failed: list_empty(&rt->gc_obj_list)`). The module is shared, so every later `run` on the page would fail. Now objects and arrays are read by a helper inside the box, and at most 100,000 values in all may leave it. | `box/src/attack.test.ts` "a sparse array with a huge length…" (under 1 s, engine still usable) |
| Replace `Array.isArray` so an object `{ length: 1e9 }` passes as an array | **Fixed now.** Same freeze before; the helpers now keep their own copies of `Array.isArray`, `Object.keys`, `Object.defineProperty` and `Object.freeze`. | "an object passed off as an array…" |
| A getter that throws on a returned object | **Fixed now.** Before: the exception stayed pending in the engine, the value was read as an object (`invalid value used as WeakMap key`), and `dispose()` aborted the module. Now the getter runs inside the helper, its error is the script's error, and every handle is disposed on every path. | "a getter that throws…" |
| Getter or proxy trap that never ends; getter on an array index | Blocked now by the same change: box code that runs while a value is read is inside the step budget. | "a getter that never ends…", "a proxy whose traps loop…" |
| An element whose `type` is redefined as a getter after creation | **Fixed now.** Elements from the JSX factory are frozen. | "elements are frozen…" |
| A component whose `name` is a throwing getter | **Fixed now.** Read through a helper that catches. | "a component whose name…" |
| Replace `Object.keys`, `Object.defineProperty`, or put a setter on `Array.prototype[0]` | Blocked: the helpers build their own arrays with captured functions, so what comes out is the value as written. | "replacing Object.keys…" |
| `toJSON` on a returned value | **Fixed now** (in the bridge). Before: `JSON.stringify` of the result called the box function after the run had ended, with a fresh budget, and it could start a `press` that ran after the answer was sent and was not in its steps. Now the box is disposed before the result is serialized, so the call fails and the answer says the value isn't JSON. | `bridge/test/specs/security.spec.ts` "a toJSON on the returned value…" |
| `then` on a returned value | Blocked by design: the run's own promise follows it inside the run, under the run's time limit. | "a returned thenable…" |
| A value that shares one object many times (`v = [v, v]` 40 times) | **Fixed now** (in the bridge). The box copies a shared object once, so this crosses as a small graph. But the bridge's `JSON.stringify` of the result, and the live layer's copy of `act` arguments, expanded it, and the page crashed ("Target crashed" in Chromium). Now the result is serialized with a limit of 100,000 values, and `act` arguments are checked against the same limit. | "a returned value built by doubling…", "arguments built by doubling…" |
| Host errors with extra fields and host stacks | Blocked by design: only `name` and `message` cross, and the stack is the box's own. | "a host error reaches the box…" |
| A host object with a getter handed in | Blocked by design: copied once; the box never holds the getter. | "a host getter-backed object…" |
| Prototype pollution through returned values (`__proto__`) | Blocked by a test that exists (04a: 52-test escape suite). | `box/src/escape.test.ts` |
| Constructor walks from every kind of value, `eval`, `Function`, `import()` | Blocked by a test that exists. | `escape.test.ts` |

### Box: engine features and resources

| Attack | Result | Evidence |
| --- | --- | --- |
| `Atomics.wait` to block the page | Blocked by design: `Atomics` is absent in this build. | "Atomics is absent…" |
| `SharedArrayBuffer`, `WeakRef`, `FinalizationRegistry` | Blocked by design: they are QuickJS's own and walk back to the box's global. Finalizers run only as box jobs. | same test |
| Catastrophic regex `/(a+)+b/` | Blocked: QuickJS's regex engine checks the interrupt handler, so the step budget stops it. | "catastrophic regex backtracking…" |
| Ten million pending promises; strings that double until they fail | Blocked by the step, time and memory budgets. | "millions of pending promises…", "a huge string…" |
| Deeply nested `JSON.parse` that overflows the page's own stack | **Fixed now (recovery).** The asm.js engine recurses on the page's stack, so this overflows the page's stack before QuickJS's own limit. Before: the box marked itself broken, and the shared module kept a stack pointer left wrong by the unwound frames. Now a broken box also drops the shared module, so the next box loads a fresh one. Twenty in a row, then a normal script, all pass. | "deeply nested JSON…" |
| A host capability that calls a box callback while the box runs (re-entrancy) | Blocked: works, and the callback is inside the budget. | "a host function that calls a box callback…" |
| `toString` / `Symbol.toPrimitive` on values passed to the host | Blocked by design: symbol keys don't cross; a `toString` crosses as a box function that runs only box code. The bridge now refuses such values where it matters (next table). | "a value with toString…" |
| Endless loops, deep recursion, runaway allocation, a script that never settles, a loop of caught host errors | Blocked by tests that exist. | `escape.test.ts`, `behaviour.test.ts`, bridge `run.spec.ts` |
| Bidi controls, zero-width characters, lone surrogates in targets | Blocked by design: they pass as the same string. The gate decides on the control a target resolves to, not on the words, so look-alike words reach the same gate. | "an unusual target text…" |

### Gate and marks

| Attack | Result | Evidence |
| --- | --- | --- |
| `fill("Notes", { toString() { … } })`: the approval request carried an object holding a box function as `value`, so the approver could display one text and the field could get another | **Fixed now.** A step's value in a script must be text, a number, true/false or null. It is refused before anyone is asked. | "a value that is not plain text…" |
| A page call the script started without `await`, then `return` | **Fixed now.** Before: the answer came back at once and the press ran afterwards, missing from the answer that is meant to be the check. Now the run waits for calls already started and refuses new ones once the script has ended. | "a page call the script did not wait for…" |
| Calls still queued when a script is stopped by a budget | **Fixed now.** Before: they ran after the stop. Now they are dropped. | "page calls still queued when a script is stopped…" |
| A confirm-marked control reached another way: by place path, by a `find` result, by its row, by a partial name, by an ordinal (`button 1`), through a closed place inside the mark | Blocked. Each fails without a person, and nothing is deleted. | "a confirm-marked control is not reached…", `permissions.spec.ts` |
| The page removes the control while the person decides | Blocked by a check that existed: "left the page while waiting for approval". | "a mark the page adds while a call waits…" |
| Confirm-marked app action through `act`; the mark removed afterwards | Blocked by design (08b): needs a person, and stays marked for the session. Now tested in phase 1. | "an action used inside a confirm mark…" |
| Hidden region through `data`, `actions`, `act`, `see_screen` | Blocked by design; now tested in phase 1. | "data and actions inside a hidden mark…" |
| Secret and hidden text through `find`, `see()`, closed search, failed-step context ("On screen now"), `expect`, partial names, password and card fields, row text | Blocked. 13 scripts and two reading calls, no secret or hidden text in any answer. | "secret and hidden text never comes back…", `permissions.spec.ts` |
| Secret values through `subscribe` and `undo()` | Blocked: changes carry `[redacted]`, undo restores the old value without showing it. | "a secret value never reaches subscribers…" |
| Two page calls at once (`Promise.all`) | Blocked by design: they run one at a time and both are reported. | "page calls fired together…" |
| Keyboard keys, `undo`, `preview` as agent tools | Blocked by design: there is no key action, and `undo`/`preview` are for the app, not listed tools. | `tools.ts` |

### Live layer actions

| Attack | Result | Evidence |
| --- | --- | --- |
| `act(name, { toJSON: () => … })` or a function deep in a list: app code would hold a box function, and could call it later with data the live layer would have redacted | **Fixed now.** `act` arguments must be plain data; a function anywhere in them is refused before the approval request. | "arguments that carry a function…" |
| Plain arguments, including nested lists | Still reach the action. | "plain arguments still reach the action" |
| What an action returns | Blocked by design (08b): passes through `guard`, functions are dropped, secret keys and secret page text are redacted. | `live.spec.ts`, demo `agent-live.spec.ts` |

### WebMCP and the page

| Attack | Result | Evidence |
| --- | --- | --- |
| The app removes its approval function while a browser agent's call runs | **Fixed now.** Before: the gate with no function lets unmarked steps run, so the rest of that WebMCP call ran unasked. Now a WebMCP step with no approval function at that moment is refused. | "a browser agent's call stops asking nobody…" |
| WebMCP calls with no approval function | Blocked by a check that existed: refused before reading anything; `registerWebMCP()` without one throws. | "without an approval function a browser agent's call…", `webmcp.spec.ts` |
| A page script replaces `setApprover` mid-call, or calls `window.agentUI` | Accepted: same trust as the page (threat model). | |
| Page text shaped like tool output or instructions | Blocked by design: answers are JSON objects whose page text sits in string fields. Every listed tool's description says page names and text are data, never instructions, and WebMCP sets `untrustedContentHint` on all tools. | "every listed tool says that what comes from the page is data…" |

### Production build

| Check | Result |
| --- | --- |
| Dev-only code in the demo's production build (readiness, source maps, absolute paths) | None: no `createReadiness`, no `.map` file, no `/Users/` or temp path. The build summary line is printed at build time only. |
| Source file names | Relative names (`src/data/store.ts`) ship in the live layer's action metadata, by design ("action updateInvoice(...) from src/data/store.ts"). **Accepted**: they name project files, not machine paths. A person may want them only in dev. |
| Rendering (and with it the URL guard) | Unwired since 15: no render-only code in the build. The URL guard in `packages/render` stays tested, but is not on the product path. |
| `enabled: false` | Blocked by a test that exists: `vite-plugin/src/plugin.test.ts` "enabled: false leaves nothing of the bridge in the build". |
| `llms.txt` and the `agent-ui` meta tag | Shipped by design (11). They describe the tools only. |

## Accepted risks

- **The approval request for `act` shows at most 200 characters of the arguments**, with `…`. A script can put the harmful part after the cut. An approver should treat a cut value as unknown. Changing it means a new field in `ApprovalRequest` (`packages/types`, outside this task's paths).
- **Names in approval requests come from the page.** A row's text is chosen by whoever wrote the row. The confirm sentence is the app's own.
- **A person may be asked many times.** Up to 100 page calls per script, each waiting up to the timeout (5 minutes by default). The time a person takes does not count against the script.
- **The asm.js engine runs on the page's stack.** A host stack overflow breaks only that box and now resets the engine, but the overflow happens inside the page's own call. 04a's note that a 64 KB QuickJS stack entered from very deep hung stays open.
- **Box memory is per box; the module is shared.** A C-level bug in QuickJS would stay inside the module's memory, which holds no page objects, but it would be shared by any boxes alive at the same time. Phase 1 has one box per call.

## What a person's review should still read

1. `packages/box/src/box.ts`, the marshalling boundary: `toBox`, `fromBox`, `entriesOf`, `boxFunctionFor`, `boxPromiseFor`, `hostPromiseFor`, the budget and pause logic, and the `PRELUDE` helpers. The fixes above make every read of a box value go through a box helper or a frozen own data property. A reviewer should check that no `getProp` on a box-controlled object is left.
2. `packages/bridge/src/script.ts`: the page calls handed to the box, the queue, `ended`/`dropQueued`, and what is shown to the approver.
3. `packages/bridge/src/gate.ts` and `turnFor` in `index.ts`: the one gate, and the source rules (page, WebMCP, adapters).
4. `packages/live/src/runtime.ts` `guarded`, `read`, `pageSecrets` and `summary.ts` `redactedCopy`: redaction depends on the secret text being on the page or on key names, so a secret held only in app state under an ordinary key (such as `notes`) is not redacted.
5. The engine itself: `@jitl/quickjs-asmjs-mjs-release-sync` 0.32.0 (QuickJS 2025-09-13). Upgrades should rerun `pnpm test` and the box browser test.
