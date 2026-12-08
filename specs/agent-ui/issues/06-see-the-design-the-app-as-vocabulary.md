# 06: "See the design": the app as the vocabulary

Labels: `ready-for-agent`
Type: AFK

## Parent

`specs/agent-ui/prd.md`

## What to build

What the agent needs before it can render: the app's building blocks, learned from the app itself, with nobody registering anything.

- **Every component the app uses.** The app's own components and ones it imports from packages. The rule is "if the app uses it, the agent can use it".
- **Props from the types.** Names, types, which are required, the allowed values of literal unions, callback signatures, and doc comments where they exist.
- **How the app really uses each one.** Real examples taken from the app's own markup, the props it usually passes, what usually goes inside it, and which components appear together. This is what tells the agent that a card title goes inside a card header inside a card; the types alone do not.
- **Ranking in place of curation.** How often each component is used across the codebase. The most used come first.
- **Design facts.** Tokens read from the app's CSS automatically. If the project has a design document, its rules are included.
- **"See the design".** A small first answer: the most-used building blocks with one real example each, the tokens, and any rules. Search by words ("something for a table"). Detail for one component on request: all its props and more examples.
- **Optional overrides.** A list to include or exclude files. Nothing is required.

This uses the build-time reader from issue 05; extend that one pass, do not add a second.

## Acceptance criteria

- [ ] On the demo app, with no configuration, the first answer lists the building blocks the app uses most, each with an example copied from the app's source.
- [ ] The first answer stays small: state its size in tokens and keep it under 2,500.
- [ ] Detail for a compound component shows the correct nesting, taken from real usage.
- [ ] A component imported from a package appears with its props.
- [ ] Tokens defined in the demo app's CSS appear by name and value.
- [ ] A design document placed in the project appears in the answer; without one the answer is still complete.
- [ ] Fixture tests cover components written as named functions, arrow functions, memo and forwardRef wrappers and default exports; literal unions; optional props; callbacks; doc comments.
- [ ] Excluding a folder removes its components from every answer.
- [ ] Editing a component in the dev server updates its entry without a restart.
- [ ] A production build answers "see the design" correctly.

## Keep in mind

- Give the model facts and let it judge. Do not build rules that decide for it which component is "right"; show usage counts and examples.
- A messy codebase gives a messy vocabulary. Ranking is the first defence and the exclude list is the escape hatch. Report what a duplicate or legacy component looks like in the answer.
- The examples are shown in the same form the agent will write in issue 07.

## Blocked by

- 05

## User stories covered

2, 4, 7, 8, 9, 47, 48, 49, 50
