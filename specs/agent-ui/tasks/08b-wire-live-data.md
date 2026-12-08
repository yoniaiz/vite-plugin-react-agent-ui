# 08b: Wire rendered UI to live data, real actions and the agent

Model: opus. Depends on: 07, 08a. Read with: `README.md`, `_launch-notes.md`.

## Goal

Finish issue `issues/08-wire-rendered-ui-to-the-app-and-the-agent.md` by wiring 08a's live data layer (`packages/live`) into the plugin, the bridge, `run` and rendered views. After this, "see the screen" shows the page's data, scripts compute over it in the page, rendered views follow live data and call the app's real actions, and clicks in a rendered view reach the agent. 09 adds surfaces and 11 adds connection adapters on top, so keep the event channel to the agent as one place both can use.

## Read

- `issues/08-wire-rendered-ui-to-the-app-and-the-agent.md`: acceptance criteria; they are your done criteria. 08a met several in its package (its report says which); re-check those through the plugin.
- `reports/08a.md` (API, instrumentation rule, cost, and the gaps: actions the app imports directly, React 18 refs), `packages/live/src/index.ts`.
- `reports/10f-a.md` and `reports/10fb.md`: the bridge and plugin changed since 07 (inferred names, pre-bundled runtime in `virtual:agent-ui/core`); build on that.
- `reports/07.md`, `reports/07r.md`, `packages/render/src/index.ts`, `reports/03.md` (the permission gate; extra-power switches belong in `gate.ts`).
- `packages/vite-plugin/src/` (all) and the `run` files in `packages/bridge/src/`.
- `apps/demo/src/data/store.ts`, `hooks.ts`, `screens/Invoices.tsx`, `screens/InvoiceDetail.tsx` (read-only).

## Owned paths

- `packages/vite-plugin/**`, `packages/bridge/**`, `packages/types/**`, `packages/render/**`, `packages/live/**`, `packages/box/**` (only what wiring needs)
- `apps/demo/e2e/agent-*.spec.ts`. No other change in `apps/demo`.

## Do

1. Plugin: register 08a's transform from the same reader (no second reader; 08a's idea about reusing the reader's parsed source is in scope if it is the simplest way to share it). Expose the live layer at the bridge's injection point.
2. Close 08a's gaps: (a) actions the app imports directly from its own modules and calls in handlers (the demo's `updateInvoice`, `selectInvoice`, `deleteInvoice`) are offered as the app's real actions, recorded as consequential; (b) React 18: no ref warning on function components without `forwardRef` (test with React 18 on a fixture).
3. "See the screen" includes the page's data as shape plus a small sample; scripts can read data by words, filter and total it in the page and return only the result.
4. Rendered views: use the app's data and update when it changes; call the app's real actions and data hooks; hold local state; send an event to the agent on click or submit (push where the connection can, and a `wait_event` call where it cannot); the agent can update a view's data or props without redrawing it.
5. Extra powers as switches in the gate: raw network and the app's storage are off; a view that asks causes the user to be asked at that moment; the app owner can pre-allow or forbid each in the plugin options; each view gets a small storage of its own that survives a reload. A confirm-marked action reached from a rendered button always asks the user with the app's sentence. Secret and hidden marks hold for data.
6. Browser tests on the demo through the plugin for every acceptance criterion of issue 08; check instrumentation on a production build and state its cost on Transactions (reuse 08a's bench).

## Out of scope

- Marked divs, keep, in-place (09). Adapters for agent SDKs (11). List ideas under `## Found outside scope`.

## Verify

```bash
cd <repo>
pnpm typecheck && pnpm test
pnpm --filter @agent-ui/bridge test:browser
pnpm --filter @agent-ui/vite-plugin test
pnpm --filter @agent-ui/live test:browser
pnpm --filter demo build && pnpm --filter demo e2e
grep -rn "agent-ui\|data-agent" apps/demo/src || echo "demo source has no agent code"
```

## Done when

- Every acceptance criterion of issue 08 is met; the report says how each was checked.
- Report written per `_launch-notes.md`, last line `TASK 08b COMPLETE` or `TASK 08b BLOCKED: <reason>`.
- If context passes about 60%, write `handoffs/08b.md` and stop with `TASK 08b BLOCKED: handoff written`.
