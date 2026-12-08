# Generating UI: how the libraries work, and how generated UI is measured

Researched on 2026-12-05 from page summaries, not from reading source. Treat API names and numbers as reported by those pages on that date. This file supports the "render" half of the product and the deferred language experiment.

## How each library lets the agent describe UI and lets that UI do things

### A2UI (Google)

- The agent's payload is declarative: component types and properties. The docs say it is "never raw HTML, CSS, or executable scripts".
- The app's components are declared in a catalog with JSON Schema. The agent side validates that each component exists in the catalog.
- Messages: `createSurface`, `updateComponents` (a component with an existing id replaces the stored one), `updateDataModel` (a JSON Pointer path and a value), `deleteSurface`. The UI is a stream of JSON messages with a flat component list, so it can be rendered while it arrives.
- Each surface has its own data model. Inputs bind two-way to a path and update locally without contacting the agent.
- A component does things in two ways:
  - `action.event`: the renderer resolves bindings and sends an `action` message to the agent (name, surface, source component, context). This starts an agent turn, and the agent does the work.
  - `action.functionCall`: runs a named function from the catalog locally, with no agent turn. The basic catalog has formatting, validation and `openUrl`. The app developer implements these ahead of time; the agent only calls them by name.
- v1.0 adds functions the agent can answer (`callAgentFunction`), who may call a function, and a flag requiring user activation.
- So an A2UI component cannot make its own HTTP request or run arbitrary logic.

### OpenUI (Thesys)

- Components are defined by hand: `defineComponent({ name, description, props: z.object(...), component })`, collected with `createLibrary`. Zod 4.
- The prompt comes from the library: `library.prompt({ preamble, additionalRules, examples })`.
- The model writes OpenUI Lang, a line-oriented language of the form `identifier = Expression`, for example `root = Stack([chart])`. Arguments are positional.
- A streaming parser renders what it can as text arrives.
- Interactivity: actions (`defineAction`, `onAction`), reactive `$variables` for state, and `Query()` and `Mutation()` that run through a tool provider (a function map or an MCP client). So generated UI can fetch and change data through tools without a model turn.
- Reported from production: 0.9% of generations reach a user broken, and 88% of validation failures are repaired.

### json-render (Vercel Labs)

- Catalog defined by hand: `defineCatalog(schema, { components, actions })` with Zod props; a registry maps each to a React component.
- `catalog.prompt()` returns the system prompt. The library does not call a model.
- The spec is a flat JSON map: a root id and elements with type, props and children ids. Streaming is JSON Lines of JSON Patch operations.
- State and binding: a top-level state object, `$state` reads, `$bindState` two-way binding, `repeat` over a list, `$cond`, `$template`.
- Actions are declared in the catalog with parameter schemas and handled by the app.
- The model composes catalog components only: "not an iframe, not markdown, not generated code".
- A prebuilt set of 36 shadcn component definitions exists.

### Tambo, Hashbrown, CopilotKit

- All register components by hand with schemas.
- Tambo's interactable components register themselves when mounted and get update tools for their props.
- Hashbrown adds a sandboxed JavaScript runtime (QuickJS in WebAssembly) where host functions must be exposed explicitly. This is a precedent for our closed box.
- CopilotKit's taxonomy: controlled (the agent picks a pre-built component), declarative (the agent returns a spec, as in A2UI) and open-ended (the agent returns HTML, shown in a sandboxed iframe).

### What this means for parity

To match these, generated UI in our plugin needs:

- composing the app's components with props;
- local state and two-way binding for inputs;
- lists and conditions;
- actions handled in the page, and events sent back to the agent that start a turn;
- data fetched and changed through functions the host provides, without a model turn;
- the agent updating what is already rendered, both structure and data;
- rendering while the output arrives, where the connection allows it;
- validation with a repair loop.

## OpenUI's generation benchmark

Repository: https://github.com/thesysdev/generative-ui-bench. Pages: https://www.openui.com/benchmarks and `/benchmarks/methodology`. It compares OpenUI, A2UI and json-render. OpenUI built it and runs it. No license was found on the repository page or README, so check before publishing results built on it.

**Setup**

- 46 screen briefs in five complexity bands, about nine per band.
- One catalog of 70 equivalent components, derived from OpenUI's public component library; a tool checks the A2UI and json-render catalogs stay equivalent to it. Each format's prompt comes from its own SDK.
- Four generations per brief, temperature 0.7, 16,384 output-token limit.
- Six models for the framework comparison, 1,104 generations per format. A separate 31-model board covers validity and cost.
- Published: the briefs, the catalog, per-format adapters, raw model outputs and scored verdicts, so results can be rescored offline.

**What a valid screen means**

It parses and produces a root; uses only known components with valid required and enum props; every reference resolves and nothing is orphaned; it is not truncated; and it has at least as many reachable components as the brief's requirements. Scoring is deterministic, by each format's own SDK code plus a shared completeness layer. Render success is recorded separately as whether a non-blank screen appeared.

**Results as published**

| Format | Valid | Rendered | System prompt tokens | Mean output tokens |
| --- | --- | --- | --- | --- |
| OpenUI | 96.9% | 99.9% | 5,031 | 1,362 |
| A2UI | 95.6% | 96.6% | 12,610 | 2,823 |
| json-render | 82.8% | 99.6% | 7,651 | 3,258 |

At the hardest band (16 to 18 requirements): OpenUI 90.6%, A2UI 93.2%, json-render 71.9%. Streaming times on the page are estimates computed from token counts, not measured.

**Adding a format**

The README says a new format is one folder exposing a system prompt and an `evaluate(text, { reqs })` verdict.

**What it does not measure**

Interactivity, visual quality, and how much work integration takes. The component-count floor does not prove the requirements were understood. It is one shot with no repair round.

**A second, smaller benchmark** in OpenUI's README counts tokens over seven scenarios with a GPT tokenizer: OpenUI Lang 4,800 total against json-render 10,180. The JSON versions were converted from parsed OpenUI output, not written by a model.

## What this means for the language experiment (deferred, needs the user)

- The numbers to beat for "right first time": 96.9% valid at about 1,400 output tokens per screen.
- The experiment: add JSX markup as a format, with its prompt generated automatically from the 70 components' types, and compare like for like with the published rows.
- The benchmark is one shot, so the score is decided almost entirely by the language. The JSON formats lost on both validity and length.
- If OpenUI's language wins clearly, it can be used under the hood (MIT). The language is a replaceable layer.
- It needs API access to several model providers and a budget, which is why it is not an issue an agent can finish alone.

## How researchers evaluate generated UI

| Work | Method | Finding |
| --- | --- | --- |
| "Generative UI: LLMs are Effective UI Generators" (Google, arXiv 2604.09577) | Pairwise human preference with Elo ratings, generation time excluded. Dataset PAGEN of expert-built sites. | Expert site 1800, generated UI 1736, markdown 1438. Generated UI preferred over markdown 82.8% of the time. |
| "Beyond a Single Judge" (arXiv 2607.28439) | A panel of five model personas scoring screenshots, validated against five human ratings each on 7,000 screenshots. | Agreement with humans rises from 0.716 for a single model judge to 0.922 for the panel. |
| UI-Bench (arXiv 2508.20410) | Expert pairwise comparisons of 300 generated sites, ranked with a TrueSkill-style model. | A public leaderboard and evaluation framework. |

Reusable methods:

- Pairwise human preference with a rating model gives rankings with confidence intervals.
- Any model judge should be validated against human ratings before its scores are trusted.
- Score whether the UI works separately from how it looks.

## Sources

- https://a2ui.org/concepts/overview/ and the linked concept pages on data binding, actions and functions, messages and catalogs
- https://raw.githubusercontent.com/thesysdev/openui/main/README.md and https://www.openui.com/docs
- https://www.openui.com/benchmarks, https://www.openui.com/benchmarks/methodology, https://github.com/thesysdev/generative-ui-bench
- https://github.com/vercel-labs/json-render and https://json-render.dev/docs
- https://docs.tambo.co/llms-full.txt
- https://hashbrown.dev/docs/react/concept/runtime
- https://www.copilotkit.ai/blog/the-developer-s-guide-to-generative-ui-in-2026
- https://arxiv.org/abs/2604.09577, https://arxiv.org/abs/2607.28439, https://arxiv.org/abs/2508.20410
