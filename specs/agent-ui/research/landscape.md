# Landscape: who else is here, and where the gap is

Researched on 2026-12-05. Most entries come from web searches and page summaries, not from reading source, and vendor pages describe themselves favourably. Vercel UI SDK is the exception: it was read from source and has its own file, `ui-sdk.md`.

## The two competitors the user named

- **Google A2UI** does the "generate" job: an agent describes UI and the app renders it. Details in `generation-libraries-and-benchmarks.md`.
- **Vercel UI SDK** does the "operate" job: an agent operates the UI on screen. Details in `ui-sdk.md`.

The product is both jobs at once, on an app as it is.

## Three groups

### 1. "Pick from my components": the model writes a spec that names components from a list

| Project | Notes |
| --- | --- |
| A2UI (Google) | Open protocol, Apache-2.0. v0.9 on 2026-04-17 landed an official React renderer; docs now show v1.0. The app declares its components in a catalog with JSON Schema. |
| OpenUI (Thesys) | MIT. A compact custom language plus a React runtime. Components defined by hand with Zod schemas. Publishes the generation benchmark. |
| json-render (Vercel Labs) | Apache-2.0, about 20k stars. JSON spec, catalog and registry defined by hand with Zod. Needs React 19 and Zod 4. Many renderers. |
| Tambo | React SDK. Components registered by hand with Zod schemas; "interactable" components can have their props updated by the model. Its README says the hosted API stopped on 2026-10-31, leaving self-hosting. |
| Hashbrown | Components exposed by hand with schemas. Also runs model-written JavaScript in a QuickJS WebAssembly sandbox with no page access, for data scripts. |
| CopilotKit | Runtime and hooks over the AG-UI protocol. Components registered by hand. |

Every one of these makes the developer register each component by hand. None derives the list from TypeScript types. The nearest thing found is a community script that converts a Storybook manifest into a json-render catalog.

### 2. "The model writes new UI code": output runs in a sandbox outside the app

| Project | Notes |
| --- | --- |
| CopilotKit Open Generative UI | The model emits HTML, CSS and JavaScript, rendered in a sandboxed iframe without same-origin access. Generated code calls host functions the developer registered. A provider option steers visual style. |
| MCP Apps | An MCP extension: servers return HTML rendered in sandboxed iframes. |
| FastMCP generative UI | The model writes Python component code, rendered through Pyodide in an iframe. |
| Renderify | A browser runtime that transpiles model-written JSX and runs it in a worker, iframe or ShadowRealm, with its own Preact-based renderer. |

In the pages read, none renders inside the host app's React tree or uses the app's real components.

### 3. "Read or drive the existing app"

| Project | Notes |
| --- | --- |
| Vercel UI SDK | See `ui-sdk.md`. Works only on components built with it. |
| `react-devtools-cdt-mcp` (React team) | Experimental, version 0.0.1. Twelve read-only tools (component tree, props, hooks, owners, source, profiling) reached through Chrome DevTools MCP. Development builds only. No tool writes. |
| vite-react-mcp | Vite plugin plus MCP server. Reads tree, props, state through the DevTools hook. Development only. |
| agent-react-devtools (Callstack) | CLI over react-devtools-core. Reads tree, props, hooks. Development only, experimental. |
| Domscribe | Build-time stable ids for elements plus a runtime that reads props and state; the agent edits source files. Stripped in production. |
| auto-webmcp, universal-webmcp | Scan the rendered page and expose forms and buttons as WebMCP tools, one tool per form or control. |
| page-agent (Alibaba) | An in-page agent with its own model loop over a text view of the DOM. |

## The gap

Nobody combines:

- knowledge of the app extracted automatically at build time,
- working in production builds,
- operating any component library, not one specific library,
- rendered UI inside the app's own React tree, using its real components and wired to its real data and actions.

Each piece has a strong incumbent. The part nobody has is doing them together with no registration and no rebuild.

Risk to keep in mind: UI SDK's own control run shows its gain comes from the tools and not from its components, so Vercel could ship the same thing for existing apps. Vercel also owns json-render.

## WebMCP

- A Chrome "Intent to Experiment" was posted on 2026-05-15 and approved for an origin trial from M149 to M156, with shipping targeted for M157 on desktop and Android. These are planned milestones from the mailing-list thread, not confirmed releases.
- Pages register tools that the browser's own agent can call. Chrome says it is working with framework developers such as React so tools can be added without re-architecting a site.
- UI SDK registers through `document.modelContext.registerTool`. The earlier announcement used `navigator.modelContext`. Check the current specification.

## DESIGN.md

- Google Labs open-sourced the format in April 2026 (Apache-2.0, repository `google-labs-code/design.md`, version "alpha").
- A plain-text design system: YAML tokens (colors, typography, rounded, spacing, motion, components) plus markdown prose sections (Overview, Colors, Typography, Layout, Elevation, Shapes, Motion, Voice, Components, Do's and Don'ts). Only Colors is mandatory.
- Tooling: a CLI that lints, diffs and exports to Tailwind and W3C DTCG token formats.
- It is framed for coding agents at design and coding time. Nothing in the spec describes an app loading it at runtime to steer generated UI. For us it is optional extra guidance next to tokens read from the app's CSS.

## Prompt-injection figures

Collected because the plugin feeds live app data to an agent. The numbers come from secondary write-ups and each lab measures differently, so they are rough.

- A public competition ran 272,000 attack attempts against 13 frontier models. Every model was beaten at least sometimes, from 0.5% to 8.5% of attempts.
- Reported for one top model's browser agent: 31.5% of attacks succeeded before the vendor's safeguards engaged, 0.5% with them.
- A separate test reported the strongest model from another vendor at 16.5% within 15 attempts.

What was concluded with the user: a strong model with clearly labelled data ignores almost all attempts, most of the protection sits on the agent's side which we do not own, and the plugin's own answer is to limit what generated logic can reach (the closed box) and to mark what needs a person.

## Sources

- https://www.copilotkit.ai/blog/the-developer-s-guide-to-generative-ui-in-2026
- https://developers.googleblog.com/en/a2ui-v0-9-generative-ui/ and https://a2ui.org/concepts/overview/
- https://github.com/thesysdev/openui and https://www.openui.com/benchmarks
- https://github.com/vercel-labs/json-render
- https://docs.tambo.co/guides/enable-generative-ui/register-components
- https://hashbrown.dev/docs/react/concept/components
- https://docs.copilotkit.ai/google-adk/generative-ui/open-generative-ui
- https://dev.to/unadlib/renderify-a-runtime-engine-for-rendering-llm-generated-ui-instantly-in-the-browser-1amf
- https://gofastmcp.com/docs/apps/generative.md
- https://react.dev/reference/dev-tools/react-devtools-cdt-mcp
- https://www.npmjs.com/package/vite-react-mcp
- https://cdn.jsdelivr.net/gh/callstackincubator/agent-react-devtools@main/README.md
- https://www.producthunt.com/products/domscribe
- https://dev.to/prasannagyde/auto-webmcp-v030-react-support-richer-schemas-and-webmcp-spec-compliance-2eo9
- https://dev.to/gr3p1p3/your-ai-agent-shouldnt-have-to-read-an-entire-website-just-to-click-a-button-50l0
- https://github.com/alibaba/page-agent
- https://groups.google.com/a/chromium.org/g/blink-dev/c/gmYffo5WOE8
- https://github.com/google-labs-code/design.md
- https://orchestkit.dev/docs/reference/skills/json-render-catalog
- https://arxiv.org/abs/2603.15714
- https://venturebeat.com/security/anthropic-browser-agent-hijacked-31-percent-before-safeguards-engaged
- https://www.anthropic.com/research/prompt-injection-defenses
