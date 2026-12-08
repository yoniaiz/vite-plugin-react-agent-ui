# 05: The app map and navigation

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

The first use of the code layer, and the feature the user called strong: the agent knows what lives on screens it has not opened.

- **Reading the code.** At build time the plugin reads the whole project once with the TypeScript compiler and keeps that program alive while the dev server runs. From the router's definitions it works out the screens, and for each screen what it contains: its components, the labels and texts found in its markup, its forms and controls, and how to reach it. First routers: React Router and TanStack Router.
- **Keeping it current.** In development the map updates when a file changes. A production build carries the map.
- **"See the app".** A small answer listing the screens with one line each. Search by words ("where is weekly digest?") returns the screens and sections that hold a match. Detail for one screen on request.
- **Going there.** `run` can navigate to a screen.
- **Hints.** When a step names something that is not on the current screen, the error says which screen holds it.
- **A demo app.** An app with several screens, built with a mainstream component library the way its docs show, using a real router, with no agent-specific code in its source. It is for development and for this issue's benchmark, not the proof on real apps.
- **A cross-screen benchmark task.** A task that starts on one screen and must change something on another the agent has not visited. Run it with our tools and with browser tools.

## Acceptance criteria

- [ ] The map lists every screen of the demo app with its main controls.
- [ ] Searching for a control's label finds it on a screen that has not been opened in the browser.
- [ ] The cross-screen task is correct in three of three runs with two or fewer tool calls and no exploring. The browser-tools baseline for the same task is recorded beside it.
- [ ] A step that names a control on another screen fails with a message naming that screen.
- [ ] Tests on small fixture projects cover both routers, nested routes, a route with a parameter and a lazily loaded screen.
- [ ] Editing a screen in the dev server updates the map without a restart.
- [ ] A production build of the demo app answers "see the app" correctly.
- [ ] The demo app's source has no import from this project and no agent-specific code.
- [ ] The readme states what the map cannot see: labels that come from translation files or from data.

## Keep in mind

- The map comes from reading code, so it is approximate. Report it as a map, with what it may have missed, and let the agent check on arrival.
- The same build-time reader will produce the vocabulary in issue 06. Build it once, so both come from one pass.
- Navigation must work through the app's own router, so the app's own guards and loaders run.

## Blocked by

- 04

## User stories covered

6, 26, 45, 46, 49
