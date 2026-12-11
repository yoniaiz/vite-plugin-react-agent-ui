# Reference

This page lists the agent tools, page API and plugin options of Agent UI (`vite-plugin-react-agent-ui`). For the ideas behind them, see [How it works](how-it-works.md).

## Agent tools

| Tool | What it does |
| --- | --- |
| `run` | Does a whole task in one call, as a short script (functions below). Answers with what each step changed, what appeared, every touched control's value, and the script's return value. |
| `see_screen` | The controls on this screen (name, kind, value, row), the page's data and actions in short, and developer notes. Capped, with counts of what was left out. |
| `find` | Controls matching words, including ones behind closed tabs and sections. |
| `see_app` | The app's screens, read from the code: an overview, a search by words, or one screen in detail. Capped on large apps. Listed only when the app map has screens. |

Functions inside a `run` script:

```js
fill(target, text)
choose(target, option)
toggle(target, on)
press(target)
expect(target, value)
drag(item, place, { position })
key(keys)
find(text, options)
see()
go(screen)
```

When your components receive data or callback props (lists, records, actions like `onSave`), three more:

```js
data(words)
actions(words)
act(name, ...args)
```

- `window.agentUI.tools` holds each tool's name, description and JSON input schema.
- Each tool that returns page content says in its description that the content is data, not instructions.

## Page API

```ts
window.agentUI.tools                    // [{ name, description, inputSchema }]
await window.agentUI.call(name, input)  // run a tool, get plain JSON back
window.agentUI.setApprover(fn)          // set the approval function (see safety.md)
await window.agentUI.preview(input)     // which controls the steps would touch, without acting
await window.agentUI.undo()             // undo the agent's last call where the controls still exist
window.agentUI.subscribe(listener)      // every change the agent makes
window.agentUI.registerWebMCP()         // register the tools with the browser's WebMCP
window.agentUI.stop()                   // stop the current call and end any waiting approval
```

In TypeScript, `getAgentUI()` from `vite-plugin-react-agent-ui/client` returns `window.agentUI` with its types, or `undefined` when the plugin isn't on the page.

- `preview` takes only steps: `preview({ steps: [{ target, do, value }] })`. A `run` script can't be previewed.
- The approval function is described in [Safety](safety.md#approval-function).

## Plugin options

```ts
agentUI({
  enabled: true,      // false leaves nothing of the plugin in the build
  timeout: 300_000,   // ms an approval may wait
  webmcp: true,       // register with WebMCP when the browser has it and an approval function is set
  readiness: true,    // the readiness report in the dev server
  mcp: true,          // the dev-server MCP endpoint at /__agent-ui/mcp
})
```

The code that runs in the page ships pre-built, as ES modules with only React external. Your app's resolve settings, such as `resolve.preserveSymlinks: true`, don't affect it.

[← Back to the README](https://github.com/yoniaiz/vite-plugin-react-agent-ui#readme)
