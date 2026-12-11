# How it works

This page explains how Agent UI (`vite-plugin-react-agent-ui`) reads and operates your app, and what the readiness report checks.

## In the page

The bridge is the part of the plugin that runs in the page.

- It reads what the page already tells screen readers: roles, names, states.
- It finds a control by the words a person reads, such as "Priya Shah > Role" or "Email > Weekly digest".
- It opens closed tabs, sections, row menus, dialogs and table pages to reach a control.
- It acts the way a person does, so your component library's own behaviour runs.
- Every step fails unless its change really held.

When a control has no accessible name, the bridge infers one from visible text (a column header, a placeholder, the text before it), then from the props of the component that rendered it. It says the name was inferred. The [readiness report](#the-readiness-report) lists each such gap.

## In the code

- At build time, the plugin reads your app with the TypeScript compiler. It records every screen, what is on it, and how to get there: see [The app map](app-map.md).
- A light build-time transform of your components lets the bridge see which data and actions are on the page, without reading React internals.

## The sandbox

An agent's `run` script runs in QuickJS, a separate interpreter compiled to plain JavaScript.

- It can call only the functions handed to it.
- It has no `window`, `document`, network, storage or timers.
- It works under a strict Content-Security-Policy (no `eval`, no WebAssembly).

## The gate

Every step that changes something passes one gate you control: the attributes and an optional approval function. See [Safety](safety.md).

## The readiness report

An agent finds controls by their names, as a screen-reader user does. Where your app gives a control no name, both are stuck.

In the dev server, the plugin checks each screen once it settles, and each dialog once it opens. It prints one collapsed group per screen in the browser console:

- controls with no name,
- form fields with no label,
- icons that carry meaning but are hidden from the accessibility tree.

Each item gives its place in your source (exact where the code reader can tell, else the screen's component) and the fix, such as `add aria-label="Delete"`.

- It checks the same controls the agent uses, and lists those with no accessible name.
- The suggested name comes from the element's title, name attribute or icon, else from what the bridge infers.
- `vite build` ends with a short summary of what the last dev run saw.
- None of this ships in a production build.
- Turn it off with `agentUI({ readiness: false })`.

[← Back to the README](https://github.com/yoniaiz/vite-plugin-react-agent-ui#readme)
