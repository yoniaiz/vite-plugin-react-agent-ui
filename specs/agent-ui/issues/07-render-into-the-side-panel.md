# 07: Render into the side panel, with compiler-style feedback

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

The first rendering slice: the agent writes UI out of the app's building blocks, and it appears in a side panel inside the app, looking like the app. No wiring to live data yet; that is issue 08.

- **Writing.** Inside `run`, the agent renders markup and small components built from the vocabulary of issue 06. The working language is JSX markup; keep the reader behind a narrow interface, because the language may be replaced after the deferred experiment.
- **Checking.** Before anything renders, what the agent wrote is checked against the vocabulary. Each mistake gets a message the agent can act on: an unknown component with the nearest real one, an unknown prop, a value outside the allowed set with the allowed values listed, a missing required prop.
- **Rendering inside the app.** The result is rendered inside the app's own React tree, so it has the app's theme, routing and data access. It runs in the closed box from issue 04; nothing the agent wrote is handed to the browser's own engine.
- **The side panel.** A panel we ship that sits beside the page without covering or changing it, styled from the app's tokens. A modal on request, for when the agent needs the user's full attention.
- **The frame.** Every view has a title, a small "made by the assistant" mark, close, and undo. It shows a building state while it is being made and a polite error state if it fails. Several views stack as tabs.
- **The answer.** Either done, with what is now shown and plain layout facts (it came out empty, it overflows its container), or the errors to fix, including the message of a component that threw.
- **Changing it.** The agent can replace or remove a view it rendered, by the id it was given.

## Acceptance criteria

- [ ] On the demo app, the agent renders a summary card composed of the app's own components into the side panel, with one line of plugin config and no change to the app's source.
- [ ] The panel and the view use the app's tokens; a screenshot is saved with the results.
- [ ] Each class of mistake returns its message, covered by tests: unknown component, unknown prop, value not allowed, missing required prop.
- [ ] A component that throws while rendering does not break the app; the user sees the error state and the agent gets the message.
- [ ] A view that renders empty, and one that overflows, are reported as such.
- [ ] Undo removes the view; close hides it; a second view appears as a second tab.
- [ ] Rendered UI can read the app's theme and navigate with the app's router, which shows it is inside the app's tree.
- [ ] It works in a production build and under a strict content security policy.
- [ ] After one failed attempt with an error message, an agent corrects the view in the next call; record a transcript of one such round.

## Keep in mind

- The panel has to be mounted inside the app's React tree, below the app's own providers, or rendered UI loses theme, routing and data access. Finding that place with no app code is the hard part of this issue; write down how it was solved.
- The frame is the user's guarantee that generated UI is always identifiable and removable. Do not let a view render without it.
- Where the connection to the agent can stream, show the view while it is being written. Where it cannot, the building state is enough.

## Blocked by

- 04
- 06

## User stories covered

28, 31, 32, 35, 51, 52, 53, 57
