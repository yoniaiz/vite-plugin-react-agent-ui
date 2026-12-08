# 26: Adversarial security review and stress test

Model: opus. Depends on: 23. Read with: `README.md`, `_launch-notes.md`.

## Goal

Before publishing, the user wants to be sure the project is safe: "really make sure we are fine here and stress test it and edge cases check it." The threat: an agent is tricked by text on a page (prompt injection) into writing a malicious `run` script, or a page script calls `window.agentUI` directly. Try hard to break the sealed box, the gate and the bridge, fix every real problem you find with a test that proves it, and write down what you tried.

## Read

- `research/closed-box.md` (design, the 52 escape tests, known limits), `reports/04a.md`, `reports/04b.md`, `reports/03.md` (gate, marks, approval, WebMCP), `reports/08b.md` (live data, actions, switches), `reports/09.md` and `reports/15.md` (the URL guard; what is unwired).
- `packages/box/src/` (all, especially `box.ts`, the marshalling boundary), `packages/bridge/src/` gate, marks, `script.ts`, `index.ts`, `webmcp.ts`, `packages/live/src/` (what data reaches scripts), `packages/vite-plugin/src/` (what is injected, discovery, readiness in production).

## Owned paths

- `packages/box/**`, `packages/bridge/src/**` and `packages/bridge/test/**`, `packages/live/src/**` and tests, `packages/vite-plugin/src/**` only for security fixes; not `package.json` or build configs (task 24 works there).
- `research/security-review.md` (new).

## Do

1. Think as an attacker; write each attack as a test first:
   - Box escapes beyond the existing 52: host objects leaking through values passed in and out (functions, proxies, getters, `toJSON`, `Symbol.toPrimitive`, `then` on returned objects, errors carrying host stacks), prototype pollution through returned values, re-entrancy (a capability called while another is pending), resource exhaustion (memory, deep JSON, huge strings, many promises), timing of budgets, `Atomics`, `SharedArrayBuffer`, `WeakRef`, `FinalizationRegistry`, regex catastrophic backtracking, unicode tricks in targets.
   - Gate bypasses: reaching a confirm-marked or secret control through another path (find results passed back, `data()` / `actions()`, inferred names, revealing presses, row menus, keyboard keys, undo, preview), marks added or removed by the page while a call runs, a hidden region revealed through text search or errors, a secret value leaking through error messages, `see_screen` samples, return values, change logs or `subscribe`.
   - Actions from the live layer: calling an app action that is consequential without the gate; arguments that smuggle functions.
   - Page-side: what a hostile third-party script on the page can do with `window.agentUI` that it couldn't do anyway; WebMCP registration without an approver; `setApprover` replaced by a page script mid-call.
   - Prompt-injection surface: page text that tries to look like tool output or instructions in answers; check every answer says page content is data.
   - Production build: nothing dev-only (readiness, source paths) shipped; the URL guard and `enabled: false`.
2. Fix every real issue in the smallest way, each with its failing-then-passing test. Do not change behaviour the benchmarks rely on without saying so; run `pnpm --filter agent-benchmark e2e` and the bridge suite after fixes.
3. `research/security-review.md`: threat model, every attack tried and its result (blocked by design / blocked by a test that exists / fixed now / accepted risk with reason), and what a person's review should still look at.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/box test:browser && pnpm --filter @agent-ui/bridge test:browser && pnpm --filter @agent-ui/live test:browser
pnpm --filter demo e2e && pnpm --filter agent-benchmark e2e
```

## Done when

- Every attack in item 1 tried and recorded; every real issue fixed with a test; suites green.
- Report written per `_launch-notes.md`, last line `TASK 26 COMPLETE` or `TASK 26 BLOCKED: <reason>`.
