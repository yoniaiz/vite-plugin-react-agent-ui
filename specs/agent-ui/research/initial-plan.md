# The initial plan: summary, and what survived

Background only. The user pasted this plan at the start of the 2026-12-05 session. It came from an earlier conversation with another agent. The user said everything in it could be challenged, and later that the earlier agent had not understood the goal. Where this file disagrees with `decisions.md`, `decisions.md` wins.

## What it proposed

A Vite plugin and a small React runtime, in a pnpm monorepo with three packages (shared types, browser runtime, Vite plugin) and a demo invoice dashboard.

**Build time**

- The plugin runs before the React plugin so it sees raw TypeScript source.
- It uses the TypeScript compiler API to find exported components and extract a schema for each: prop names, types, literal unions as enum values, callback signatures, doc comments.
- It uses `magic-string` to rewrite each exported component so callers receive a wrapped version, and exposes the schemas through a virtual module.
- It only instruments files matching globs. The default included feature components and excluded the `ui` folder of design-system primitives.

**Runtime**

- A wrapper around each instrumented component registers it in a singleton registry with its parent, live props and callbacks, using React context for the hierarchy. No React internals are read.
- Agent overrides are stored per instance; a component subscribes only to its own overrides, so patching one does not re-render others.
- A serializer makes props safe to return: depth limit, array truncation, cycle detection, redaction of sensitive keys.

**Four tools**

- `get_tree`: a compact outline of mounted instrumented components.
- `inspect_node`: live props, overrides and the build-time schema of one component.
- `invoke`: call a callback prop on a mounted component, then return a diff of the tree. Guardrails: read-only mode, a deny list, a hook before invoking.
- `patch_ui`: override props, hide, or restyle a mounted component, reversibly.
- An optional WebMCP adapter.

**Proof**

Unit tests, then Playwright tests against both the dev server and a minified production build of the demo.

## What survived into the agreed design

- A Vite plugin that reads TypeScript source at build time, and a runtime in the page.
- Extracting component props from types with the TypeScript compiler, and keeping one compiler program alive for the dev server's lifetime.
- Working in minified production builds, not only in development.
- Not reading React internals. This was not discussed again in the session; it is carried over as an assumption.
- Safe serialization of what is returned to the agent, with redaction.
- An approval hook before consequential actions, and a WebMCP adapter.
- Hidden things stay addressable so they can be restored.
- Reversible changes.

## What was dropped or changed, and why

- **The four tools as the whole product.** They read, drive and tweak UI that exists. Nothing in them creates UI. The agreed product does both jobs.
- **Instrumenting feature components and excluding design-system primitives.** For rendering this is backwards: primitives are the easy building blocks. The agreed rule is that anything the app uses is available, with no lists.
- **Operating only through callback props.** UI SDK's benchmark showed why this fails: component libraries keep state such as the selected tab inside themselves, so there is no app callback to call, and calling one directly skips the library's own behaviour. The agreed design reads and operates standard controls through what the page publishes for assistive technology, and uses the build-time knowledge for what the page cannot say.
- **One tree outline as the agent's view.** Replaced by three ways of seeing: the screen, the app map, the design.
- **A demo app we write as the proof.** A demo is still needed for development, but the proof is competitors' benchmarks and real apps we did not write.
- **`patch_ui` as a headline tool.** Overriding props of mounted components is close to in-place rendering, which is deferred until the user has seen an example.
