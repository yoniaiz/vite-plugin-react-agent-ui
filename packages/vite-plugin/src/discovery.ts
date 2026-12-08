import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import type { Plugin, ResolvedConfig } from "vite"

const LLMS_FILE = "llms.txt"
const META_NAME = "agent-ui"
const META_CONTENT =
  "This page has agent tools at window.agentUI: read window.agentUI.tools (name, description, inputSchema), then await window.agentUI.call(name, input). Use run with a short script instead of clicking. Also registered through WebMCP (document.modelContext) when the browser and the app allow it."
const TITLE = /<title>([^<]*)<\/title>/i

function appTitle(root: string) {
  const html = path.join(root, "index.html")
  const title = existsSync(html) ? TITLE.exec(readFileSync(html, "utf8"))?.[1]?.trim() : undefined
  return title || "This app"
}

function llmsText(title: string) {
  return [
    `# ${title}`,
    "",
    "> The pages of this web app carry tools for AI agents, so an agent can operate the app without clicking through it.",
    "",
    "### Agent tools",
    "",
    "Every page of this app has agent tools at `window.agentUI`:",
    "",
    "- `window.agentUI.tools` lists each tool's name, description and JSON input schema.",
    "- `await window.agentUI.call(name, input)` runs one in the page and returns JSON.",
    "- `run` takes `{ script }`: a short script that fills, chooses, toggles and presses controls by their words and moves between screens, so a whole task is one call. Use it instead of clicking.",
    "- `see_screen`, `find` and `see_app`, when listed, read the screen and the app's other screens.",
    "- A step on a control the page marks as needing a person waits for that person's approval.",
    "- Where the browser supports WebMCP and the app allows it, the same tools are registered with `document.modelContext`.",
    "",
  ].join("\n")
}

function discovery(): Plugin {
  let config: ResolvedConfig | undefined
  const appHasOne = () => !!config?.publicDir && existsSync(path.join(config.publicDir, LLMS_FILE))
  const url = () => `${config?.base ?? "/"}${LLMS_FILE}`

  return {
    name: "agent-ui:discovery",
    configResolved(resolved) {
      config = resolved
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== url() || appHasOne()) return next()
        response.setHeader("content-type", "text/markdown; charset=utf-8")
        response.end(llmsText(appTitle(server.config.root)))
      })
    },
    generateBundle() {
      if (config?.build.ssr || appHasOne()) return
      this.emitFile({ type: "asset", fileName: LLMS_FILE, source: llmsText(appTitle(config!.root)) })
    },
    transformIndexHtml: () => [
      { tag: "meta", attrs: { name: META_NAME, content: META_CONTENT }, injectTo: "head" },
      ...(appHasOne() ? [] : [{ tag: "link", attrs: { rel: "describedby", type: "text/markdown", href: url() }, injectTo: "head" as const }]),
    ],
  }
}

export { discovery, llmsText, META_CONTENT, META_NAME }
