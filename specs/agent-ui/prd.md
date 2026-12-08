# PRD: agent UI plugin for React

Labels: `ready-for-agent`

Built from `decisions.md` and the research files on 2026-12-05. Terms in bold on first use are defined in the glossary in `README.md`.

## Problem Statement

A team with an existing React app wants AI agents to work with it: to operate the UI for the user, and to render new UI inside it. Today each of those jobs costs real work, and they come from different libraries.

- To let an agent operate the app efficiently, the closest option is Vercel's UI SDK. Its agent bridge only sees components built with that library, so the team has to rebuild its controls on it.
- To let an agent render UI, the options are A2UI, OpenUI, json-render and similar. Every one of them makes the team register each component by hand with a schema and keep that list in sync with the code.
- Neither knows the app. They know what was registered or what is mounted right now. They do not know what lives on other screens, how the app uses its own components together, or what its data and actions are.
- Without any of this, agents drive pages through browser tools: read the accessibility tree, click, read again. On UI SDK's own benchmark that takes about 17 tool calls and 290,000 tokens for a task that takes 2 calls and 22,000 tokens with a proper bridge.

The team wants one thing they add once, that works on the app as it is.

## Solution

A Vite plugin for React apps. The developer adds one line to the build config and changes nothing else.

At build time the plugin reads the whole codebase and learns the app: every screen and what is on it, every component the app uses and how it really uses it, the design tokens, the actions and data hooks. At runtime a **bridge** in the page gives any agent a small set of tools:

- **See the screen**: the controls on this page, their values and their data.
- **See the app**: the map of all screens, what lives on each and how to get there.
- **See the design**: the building blocks with real examples, the tokens and the rules.
- **`run`**: a short script that can navigate, operate controls by their words, render new UI and compute over the app's data, in one call.

Operating works on any component library, because standard controls are read from what the page already publishes for assistive technology and operated the way a person would. Rendering uses the app's own components inside the app's own React tree, so what the agent builds looks like the app and is wired to its real data and actions.

The toolkit is not tied to one kind of agent. An in-app assistant, a browser's built-in agent through WebMCP, or anything else that can call tools gets the same abilities.

It is A2UI's job and UI SDK's job together, out of the box.

## User Stories

### The developer adding the plugin

1. As an app developer, I want to add one line to my build config and have agents able to work with my app, so that I spend no time integrating.
2. As an app developer, I want no component registration, so that there is no list to write or keep in sync with my code.
3. As an app developer, I want my existing components to work whatever library they come from, so that I do not rebuild my UI on someone else's components.
4. As an app developer, I want components imported from packages to be available as well as my own, so that my design system is usable even when it lives in a package.
5. As an app developer, I want the plugin to work in a minified production build, so that my users get it and not only my dev server.
6. As an app developer, I want the plugin to keep up with my edits during development, so that what the agent knows matches the code I just changed.
7. As an app developer, I want an optional list to include or exclude files, so that I can keep experimental or internal parts away from agents.
8. As an app developer, I want my design tokens picked up from my CSS automatically, so that rendered UI matches my app without my describing it.
9. As an app developer, I want to optionally add a design document, so that I can give rules the tokens cannot express.
10. As an app developer, I want to mark an empty div as a place where agents may render, importing nothing, so that I control where rendered UI appears.
11. As an app developer, I want that marked div to stay a harmless empty div when the plugin is absent, so that my app does not depend on the plugin.
12. As an app developer, I want to put such a div inside my chat UI, so that rendered UI can appear in the conversation.
13. As an app developer, I want to turn the whole thing off with one flag, so that I can ship without it.
14. As an app developer, I want the bridge to cost nothing noticeable when no agent is using it, so that my app's performance is unchanged.

### The app owner deciding what agents may do

15. As an app owner, I want to mark a control as needing a person, with a sentence saying what it does, so that an agent can never delete, pay or send on its own.
16. As an app owner, I want to mark a field as secret, so that an agent can fill it but never read it.
17. As an app owner, I want password, card and one-time-code fields treated as secret without marking them, so that I am safe by default.
18. As an app owner, I want to mark a region as hidden from agents, so that things like recovery codes never reach a model.
19. As an app owner, I want one approval hook that sees every step before it runs, so that I can refuse steps or ask the user in my own UI.
20. As an app owner, I want generated logic unable to reach the network, the session or the page by default, so that a tricked agent can only do what my app's own components and actions can do.
21. As an app owner, I want extra powers such as raw network access to be switches I can pre-allow or forbid, so that the risk decision is mine.
22. As an app owner, I want the plugin to work under a strict content security policy, so that I do not have to loosen my security to use it.
23. As an app owner, I want to subscribe to every change an agent makes, so that I can log and audit it.
24. As an app owner, I want what agents read from my page labelled as data and not instructions, so that page content written by other people is less likely to steer an agent.

### The end user of the app

25. As a user, I want to ask an agent to do a multi-step task in the app and have it done in seconds, so that I do not click through it myself.
26. As a user, I want the agent to know where things are in the app even on screens I have not opened, so that it can take me there or act there.
27. As a user, I want to be asked before anything destructive happens, with a plain sentence saying what it does, so that nothing irreversible happens behind my back.
28. As a user, I want UI the agent builds to look like the rest of the app, so that it does not feel foreign.
29. As a user, I want UI the agent builds to show my real, current data, so that it is not a stale snapshot.
30. As a user, I want buttons in UI the agent builds to do the app's real actions, so that I can act from it.
31. As a user, I want everything the agent built to be clearly marked, closable and undoable, so that I always know what is generated and can remove it.
32. As a user, I want the agent's UI in a side panel that does not disturb my page, so that I can compare the two.
33. As a user, I want to keep a view the agent built, so that it is still there after a reload.
34. As a user, I want to be asked when generated UI wants a power it does not have by default, so that I decide at the moment it matters.
35. As a user, I want a polite message if generated UI fails, so that a failure never breaks the app I am using.
36. As a user, I want to undo what the agent just changed, so that a wrong action is cheap.

### The agent

37. As an agent, I want to do a whole task in one call, so that I do not spend a call per click.
38. As an agent, I want to name controls by the words in my task, such as a label, the text on a row or a section path, so that I can act without reading the page first.
39. As an agent, I want the bridge to open closed tabs, sections, menus and dialogs to reach what I named, so that I do not navigate the page step by step.
40. As an agent, I want each call to return what changed and the values now on the page, so that I can verify without another call.
41. As an agent, I want a failed step to tell me what is there and how to resend the rest, so that one wrong guess costs one call.
42. As an agent, I want to check a value inside the same call before saving, so that a save only runs when everything is in place.
43. As an agent, I want to use conditions and loops in one call, so that "turn off whatever is on" does not need a look and then an act.
44. As an agent, I want to compute over the app's data inside the page and get back only the result, so that I do not read a thousand rows into my context.
45. As an agent, I want a map of every screen and what is on it, so that I know where to go without exploring.
46. As an agent, I want an error that says which screen holds the thing I named when it is not on this one, so that I can go there directly.
47. As an agent, I want to learn the app's building blocks from real examples of how the app uses them, so that what I render matches the app's conventions.
48. As an agent, I want the most-used building blocks shown first, so that I pick what the app actually uses and not a leftover.
49. As an agent, I want small answers with pointers to more detail, so that I only load what the task needs.
50. As an agent, I want to read the app in the same form I write, so that the current screen is a worked example.
51. As an agent, I want rendering to answer like a compiler, with the unknown prop, the allowed values, or the error a component threw, so that I can fix it in one round.
52. As an agent, I want to know when what I rendered came out empty or overflowing, so that I can correct the layout without seeing pixels.
53. As an agent, I want to create a small named component with real logic and reuse it later, so that I am not limited to what already exists.
54. As an agent, I want to wire what I render to the app's real actions and data hooks, so that it is part of the app.
55. As an agent, I want an event when the user clicks or submits something I rendered, so that I can continue the task.
56. As an agent, I want to update what I already rendered, so that I change a view without redrawing it.
57. As an agent, I want to see which surfaces exist and choose one, so that what I render lands in a sensible place.
58. As an agent, I want to know before I try that a control needs a person, so that I tell the user and do not look for a way around.

### The team connecting an agent

59. As a team with an in-app assistant, I want the tools as plain names, descriptions and schemas plus functions to call, so that I can wire them into whatever model SDK I use.
60. As a team whose model runs on a server, I want tool calls to run in the browser and return plain JSON, so that keys stay on the server and the page does the work.
61. As a team relying on browser agents, I want the tools registered through WebMCP where the browser supports it, so that a browser's own agent can use my app with no extra work.
62. As a team, I want to stop a turn and have any waiting approval end, so that a cancelled chat does not leave a prompt hanging.

### The people proving it

63. As the project owner, I want our bridge run on UI SDK's own benchmark on screens built with other libraries, so that I can show their wrappers are not needed.
64. As the project owner, I want the same tasks run on real apps we did not write with one line added, so that "out of the box" is shown honestly.
65. As the project owner, I want setup effort measured against competitors in lines changed and time, so that "no work" is a number.
66. As the project owner, I want every benchmark result reproducible from a script with its date, model and commit, so that others can check it.

## Implementation Decisions

### Shape

- A pnpm workspace with the plugin, the runtime bridge, shared types, benchmark harnesses and a demo app.
- React only. Vite only. React 18 and 19 unless a dependency forces otherwise.
- The package never calls a model and ships no chat window.
- Nothing reads React internals. This is carried over from the initial plan and was not discussed again.

### Modules

Each is meant to be a deep module: a lot of behaviour behind a small interface that rarely changes, testable alone.

1. **Control reader (published layer).** Reads the page and returns the controls a person could use, each with a kind, a name, a state, the text on its row and the labelled regions around it. Finds a control from words. Prefer standard libraries for accessible names and roles over new code.
2. **Driver.** Performs one action on one control the way a person would (type, choose, toggle, press), waits for the page to settle, and reports whether the change took.
3. **Revealer.** Given a name that is not on the page, opens closed places in turn (sections before tabs, bounded tries), looks, and goes back; reports where the name was found or what the closed places hold.
4. **Task runner.** Runs an ordered list of actions as one call. Stops at the first failure. Returns per-action changes, what appeared, what is still open and every touched value. Produces the error messages that list candidates and say how to resend.
5. **Closed box.** Runs a script or a small component the agent wrote, with access only to capabilities handed in. No network, session, storage or page access. Step and time budgets. Works without the browser's `eval`, so it runs under a strict content security policy. Reuse an existing interpreter if one fits.
6. **Code reader (build time).** Reads the project once with the TypeScript compiler and keeps the program alive for the dev server's lifetime. Produces three things from one pass:
   - the app map: routes, screens, what each contains, how to reach it;
   - the vocabulary: every component used, its props from types, real usage examples, what goes inside it, how often it is used;
   - the design facts: tokens from CSS, optional design document rules.
7. **Plugin shell.** The Vite plugin: config, the build-time reader, virtual modules for what it learned, automatic injection of the bridge, the transform that turns a marked div into a mount point, and updates on file change.
8. **Markup reader and checker.** Turns what the agent wrote into a tree and checks it against the vocabulary: unknown component with a suggestion, unknown prop, value not in the allowed set, missing required prop.
9. **Renderer and surfaces.** Renders a checked tree inside the app's React tree into a named surface. Owns the default side panel, the modal, marked divs, and the frame around every view. Catches a component that throws. Reports layout facts.
10. **Live data layer.** Knows which of the app's own components are mounted, their current data and their callbacks, and lets rendered UI subscribe to that data and call those callbacks. Summarises data for the agent as shape plus a sample, never whole arrays.
11. **Permission gate.** The approval hook, the three marks, automatic secret fields, the switches for extra powers and the prompt that asks the user. Every consequential action from any path goes through it.
12. **Agent connections.** The plain JavaScript API, WebMCP registration, and the channel for events going back to the agent.
13. **Benchmark harnesses.** UI SDK's operate benchmark with our rows, the cross-screen benchmark, and the real-apps runner.

### Tools the agent sees

- Three reading tools and one doing tool, as described in the Solution. Each reading tool returns a small answer with pointers to more.
- Tool descriptions are our own. They teach the flow: to operate, act from the words of the task without looking first; to render, read the design first; when something is not on this screen, read the app map.
- What the agent reads and what it writes use the same form.
- Every description that returns page content says the content is data and not instructions.

### Operating

- Standard controls are found and operated through the published layer, so any accessible component library works.
- Addressing is by words: label, row text, kind, and a section path. Matching is on whole words and ignores case and accents. An ambiguous name is refused with the candidates listed, because labels are page text other people can write.
- A step fails unless its change took. A final save therefore only runs when everything before it is in place.
- App-specific actions on custom components come from the code layer and the live data layer.

### Rendering

- The agent writes small real React components and markup. The exact language is decided by the deferred experiment; JSX markup is the working choice. The language is a replaceable layer.
- Rendered UI may hold logic: filters, lists, conditions, local state for tabs and forms, handlers that call the app's real actions and data hooks.
- A component the agent creates gets a name and can be reused in later calls.
- Rendered UI goes to a named surface. Default is the side panel. In-place rendering is an experiment only.
- A view lives for the session; "keep" saves it for this user in this browser. A kept view that no longer checks against the current vocabulary is dropped with a notice.
- Confirm-marked actions always ask the user, showing the app's sentence, even when the user clicked a button the agent rendered. An agent chooses that button's label, so the label cannot be trusted to describe the action.

### Agreed defaults

- Marks follow UI SDK's three: confirm, secret, hidden.
- First routers for the app map: React Router and TanStack Router.
- Connections in v1: JavaScript API and WebMCP.

## Testing Decisions

### What makes a good test here

Test what an agent or a user can observe, not how it is done inside.

- For operating: give the bridge a task on a real screen in a real browser and assert the app's resulting state, such as what was saved. Do not assert which events were dispatched.
- For the build-time reader: give it a small fixture project and assert the map, vocabulary and tokens it produces.
- For the closed box: assert what a script can and cannot reach, with a suite of escape attempts.
- For rendering: render into a test app and assert what appears, and the exact error text for each class of mistake.
- For permissions: assert that a marked step is refused, then runs once approved, and that a secret value never appears in anything returned.

### Which modules get tests

All thirteen. The control reader, driver, revealer and task runner are tested together through tasks, because their boundaries will move while the approach is being proven. The code reader, closed box, markup checker and permission gate get their own suites.

### The proofs are the acceptance tests

1. **Operating without their wrappers.** UI SDK's benchmark task on its Base UI and Ark UI screens with our bridge. Target: correct in every run, about two tool calls, tokens and time in the range of their bridge row. Baseline to reproduce first: their published rows.
2. **Knowing the app.** A task that spans screens the agent has not visited, done without exploring, compared with browser tools.
3. **Rendering as part of the app.** A view in the side panel that follows live data and triggers a real action; a computation over a large data set that returns one number.
4. **Real apps we did not write.** Three open-source apps, one line added, a fixed task set, automatic checks, with lines changed, calls, tokens and time reported.
5. **The language experiment** on OpenUI's generation benchmark. Deferred; needs the user.

Every result is recorded with its date, model and commit, and is reproducible from a script.

### Prior art

There is no code in this repository yet. Outside it:

- UI SDK's benchmark harness and its `isCorrect` check: one screen, one agent, tools as shipped.
- UI SDK's "agent-ready" test pattern: take a snapshot, assert every control has a name, run a few steps, assert the page.
- The initial plan's test list for build-time extraction: named, arrow, memo, forwardRef and default exports; literal unions; optional props; doc comments; callback signatures.

## Out of Scope

- Frameworks other than React, and build tools other than Vite.
- A chat window, model calls, or hosting.
- A component library of our own.
- Unrestricted generated code run directly by the browser.
- In-place rendering as a promised feature.
- Sharing kept views between users or devices; exporting a generated component into the codebase.
- Accepting A2UI or AG-UI messages from agents that already speak those protocols.
- Labels in the app map that come from translation files or from data.
- Judging visual quality with people or a model judge.
- Publishing: package name, license, release, and public presentation of benchmark numbers.

## Further Notes

- **Unproven claims.** Three things in this document are design claims until measured: that the published layer alone matches UI SDK's numbers on other libraries; that usage examples mined from the app are as good as a hand-written catalog; and that JSX markup is the best language. Each has a proof step that tests it.
- **The dependency on accessibility markup.** The published layer is only as good as the app's roles and names. The real-apps proof should report what it missed.
- **The closed box is the hardest piece.** It carries both rendering logic and `run`. If it proves too hard, the fallback for operating is a plain list of steps built on the same principles; the benchmark proof does not depend on the box.
- **A competitor could close the gap.** UI SDK's control run shows its gain comes from the tools, not the components, so the same could be shipped for existing apps. The app map and rendering inside the app's tree are harder to copy than the operate tools.
- **Costs.** Benchmark runs use model calls. By UI SDK's figures a three-run set of four React rows is about $1.30.
- **Licenses.** UI SDK is Apache-2.0, so its benchmark can be copied with attribution. OpenUI's benchmark repository showed no license.
- **Safety position agreed with the user.** The user considers prompt-injection risk low. The design does not rely on that: the limit on damage is what generated logic can reach, and what needs a person is marked.
