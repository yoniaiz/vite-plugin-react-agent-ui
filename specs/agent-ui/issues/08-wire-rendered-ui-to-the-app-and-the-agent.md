# 08: Wire rendered UI to live data, real actions and the agent

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

What makes rendered UI part of the app: it shows the app's current data, its buttons do the app's real actions, and it can talk back to the agent. This is the second headline claim.

- **Knowing the live app.** At build time the plugin instruments the app's own components (not the small reusable primitives from packages), so that at runtime the bridge knows which are mounted, the data they currently hold, and their callbacks. No React internals are read.
- **Seeing data.** "See the screen" now includes the data on the page as a shape plus a small sample, never whole arrays.
- **Computing in the page.** A script can read that data by words, filter and total it, and return only the result.
- **Following live data.** A rendered view can use the app's data, and updates when the data changes.
- **Real actions.** Handlers in a rendered view can call the app's real callbacks and data hooks, the same ones the app's own components use.
- **Local state.** A rendered view can hold its own state for things like tabs and form fields.
- **Talking back.** A click or a submit in a rendered view can send an event to the agent. Where the connection can push, it pushes; where it cannot, the agent has a call that waits for the next event.
- **Updating.** The agent can change the data or props of a view it rendered without redrawing it.
- **Extra powers as switches.** Raw network access and the app's own storage are off. A view that asks for one causes the user to be asked at that moment; the app owner can pre-allow or forbid each in config. The view gets a small storage of its own that survives a reload.
- **Approval still applies.** A confirm-marked action always asks the user and shows the app's own sentence, even when the user clicked a button the agent rendered, because the agent chose that button's label.

## Acceptance criteria

- [ ] On the demo app, the agent renders a view of overdue invoices in the side panel that changes when the app's data changes, with no agent call in between.
- [ ] Clicking an item in that view triggers the app's real select action, and the app responds as it does to its own UI.
- [ ] A quick-edit form the agent rendered submits through the app's real update action, and the agent receives an event for the submit.
- [ ] A script totals a column over 1,000 rows and returns one number; the characters returned to the agent are under 500.
- [ ] The agent updates the data of a rendered view and the view changes without being removed and added again.
- [ ] A rendered view that tries the network without the switch fails cleanly; with the default setting the user is asked; with the owner's pre-allow it works; with the owner's forbid it is refused without asking.
- [ ] A confirm-marked action reached from a rendered button asks the user with the app's sentence.
- [ ] Secret and hidden marks hold for data: a secret value never appears in a sample or a script's result, and hidden regions contribute nothing.
- [ ] Instrumentation is checked on a production build, and its cost on a page with many components is measured and stated.
- [ ] The demo app's source is still unchanged.

## Keep in mind

- Only the app's own components are instrumented. Wrapping every small primitive would flood the picture and cost performance. Decide what counts as a primitive from facts such as usage count and prop shape, and write down the rule.
- Data that never passes through a component's props is invisible to this layer. Report what was missed on the demo app; do not hide it.
- Data hooks that change things need the same gate as actions.

## Blocked by

- 07

## User stories covered

21, 29, 30, 34, 44, 54, 55, 56, 60
