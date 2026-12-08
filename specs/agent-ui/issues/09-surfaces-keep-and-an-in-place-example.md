# 09: Surfaces: marked divs, "keep", and one in-place example

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

The rest of where rendered UI can go, and one experiment for the user to judge.

- **Marked divs.** A developer writes an empty div with a data attribute that names it as a surface, and imports nothing. At build time the plugin turns it into a real mount point inside the app's tree, so what renders there keeps the app's theme, routing and data access. Without the plugin it stays an empty div.
- **Choosing a surface.** "See the screen" lists the surfaces that exist, with their names and sizes. The agent renders to one by name. The side panel remains the default.
- **Inside a chat.** In the demo app, put a marked div inside a message of a chat UI built with a common chat library, and show a rendered view appearing in the conversation.
- **Keep.** A "keep" button on a view saves it for this user in this browser. On reload it is restored. A kept view that no longer checks against the current vocabulary is dropped with a short notice, not shown broken.
- **One in-place example.** Behind a flag, render one view next to an existing component on the page, with the same frame, layout facts and undo. This is not a promised feature. The user doubts in-place rendering is a good idea and wants to see it before deciding.

## Acceptance criteria

- [ ] A view rendered to a marked div appears there, uses the app's theme and can navigate with the app's router.
- [ ] The demo app's only change for this is the div itself; it imports nothing from this project.
- [ ] With the plugin turned off, the marked div is an ordinary empty div and the app runs.
- [ ] Several marked divs with different names work on one screen, and a div that appears later, such as in a new chat message, is picked up.
- [ ] A view rendered inside a chat message works in the demo.
- [ ] A kept view survives a reload. After its building blocks are renamed in the code, it is dropped with a notice.
- [ ] With the flag on, the in-place example renders next to its neighbour and undo restores the page exactly.
- [ ] A short report with screenshots shows the side panel, a marked div, the chat case and the in-place example, with the layout problems met in place, so the user can judge.

## Keep in mind

- This is a starting point the user expects to change. Keep the surface idea general: the panel, a marked div and an in-place position should be three cases of one thing.
- Kept views are stored in the browser. Do not store secret values in them.

## Blocked by

- 08

## User stories covered

10, 11, 12, 33, 57
