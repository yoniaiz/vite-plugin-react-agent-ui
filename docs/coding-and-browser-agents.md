# Coding agents and browser agents

This page shows how coding agents and browser agents reach the agent tools of Agent UI (`vite-plugin-react-agent-ui`).

## Coding agents: the MCP endpoint

`vite dev` serves an MCP endpoint (Streamable HTTP) at `/__agent-ui/mcp`, printed under the dev server's URLs.

Claude Code:

```bash
claude mcp add --transport http agent-ui http://localhost:5173/__agent-ui/mcp
```

Add `--scope project` to save it in the project's `.mcp.json` for your team.

Cursor, in `.cursor/mcp.json`:

```json
{ "mcpServers": { "agent-ui": { "url": "http://localhost:5173/__agent-ui/mcp" } } }
```

Any other MCP client that takes a Streamable HTTP URL works the same way.

- Its tools are the agent tools. Each call runs in an open browser tab of the app, with `source: "mcp"`.
- Nothing to install in the app. None of this ships in a production build.
- **A tab must be open.** The call goes to the focused tab, else a visible one, else the last one that reported. With no tab, the call answers with the address to open.
- **The tool list** is the open tab's, or the last list a tab reported.
- **Stop.** Cancelling the MCP request stops the call in the page. A tab that closes or reloads ends the call with an error.
- **Steps that need a person.** A step on a control marked `data-agent-confirm` is refused with "needs a person" and the app's sentence, so the agent asks you to do it. If your app sets its own approval function, that is asked instead, with `source: "mcp"`.
- **Who may call.** Only localhost and the hosts in `server.allowedHosts`. Requests from another site's page are refused.
- **Turn it off** with `agentUI({ mcp: false })`.

## Browser agents

- **WebMCP.** The agent tools are registered with the browser's WebMCP once your app sets an [approval function](safety.md#approval-function). Chrome's origin trial runs from Chrome 149 to 162. Locally, start Chrome with `--enable-features=WebMCP`.
- **The skill.** Agents that only drive the browser (Playwright MCP, Claude in Chrome) find the tools through [`skills/agent-ui/SKILL.md`](https://github.com/yoniaiz/vite-plugin-react-agent-ui/blob/main/skills/agent-ui/SKILL.md). It makes them check for `window.agentUI` before clicking. There is no standard for this yet.
- **The test result.** A browser agent used the tools in 3 of 3 runs with the skill, and 0 of 5 without it.
- **The pointer.** The plugin adds `<meta name="agent-ui">` to every page, and serves `/llms.txt` linked from the page, unless your app has its own `llms.txt`.

[← Back to the README](https://github.com/yoniaiz/vite-plugin-react-agent-ui#readme)
