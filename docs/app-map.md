# The app map

This page covers the app map: the screens Agent UI (`vite-plugin-react-agent-ui`) reads from your code, so an agent can reach screens it hasn't opened.

At build time, the plugin reads your code once with the TypeScript compiler and works out the screens from your router. For each screen it records the headings, controls, sections, texts, links, params, and how to reach it.

- In the dev server, the map updates when a file changes, with no restart or reload.
- A production build keeps the map in a small chunk, loaded when an agent first asks for it.

## Supported routers

- React Router: data routers, `<Routes>`, `useRoutes`.
- TanStack Router: code-based and file-based.
- react-admin: `<Admin>`, `<CustomRoutes>`, the dashboard and the login page.
  - Each `<Resource>` gives `/name`, `/name/create`, `/name/:id` and `/name/:id/show`.

Hash routers work too (react-admin's default, `createHashRouter`, `<HashRouter>`): `go` moves the hash.

## Using the map

`see_app` answers from the map:

- No input: the screens, one line each.
- `text`: the screens and sections that hold those words, and how to get there.
- `screen`: one screen in detail.

In a `run` script, `go` moves to a screen:

```js
go("/settings/team")
go("Settings > Team")
go("/projects/:id", { id: "42" })
```

- `go` moves through your router the way the browser's back and forward buttons do, so guards and loaders run.
- Paths are relative to Vite's `base`. A router `basename` that differs from it isn't read.
- Your app sees a history traversal (`POP` in React Router, `FORWARD` in TanStack Router), not a push. This matters only if your code checks it.
- A step whose target isn't on this screen fails, naming the screens that hold it.

## What the map can't see

The map is read from code, so it's approximate. It can't see:

- **Labels from translation files.** `t("settings.save")`, `<Trans>` and `<FormattedMessage>` give only a key, maybe with a fallback.
- **Labels from data**, such as an invoice number or a customer's name. The map shows the expression (`{invoice.number}`), so the agent knows something is there but not what it says.
- **Routes it can't read statically**, and components past its depth limit.

Once the agent is on a screen, the screen is the truth. Every answer says so.

[← Back to the README](https://github.com/yoniaiz/vite-plugin-react-agent-ui#readme)
