# Phase 1 summary: operating and navigating any React app, out of the box

All numbers in "Results" sections 1–3 come from the release run (task 43, 2026-12-08) on the release code, `packages/*/src` hash `6d36014e`, model Sonnet (`claude-sonnet-5-5`), three runs per row. Browser-tools baselines come from their original runs (they don't depend on our code). Section 4 is a validation run on slightly earlier code, labelled as such. Two fixes came after the release run, both about approvals (task 47: a confirm step inside a menu now runs once approved, where clicking the approval closed the menu; task 48: the step's answer says the approval allowed it); no measured task waits for an approval.

## What phase 1 is

A Vite plugin for React apps. The developer adds one line to `vite.config.ts` and changes nothing else. Any AI agent can then operate the app on screen and move between its screens, in a few tool calls, without the app being rebuilt on special components and without anyone registering anything.

Rendering new UI (the A2UI half of the original idea) was built and then taken out of the product path for phase 1, by the user's decision on 2026-12-06. Its code is kept, unused, with a plan to wire it back in `phase-2-rendering.md`.

## How it works, in one paragraph each

**What the agent sees.** Four tools: `see_screen` (the controls on this page, their values, and a short summary of the page's data), `find` (controls by words, including behind closed tabs and sections), `see_app` (the map of every screen, read from the code, with search), and `run` (one short script that does the whole task).

**How `run` acts.** The script runs in a sealed interpreter (QuickJS) that can only call the functions we hand it: `fill`, `choose`, `toggle`, `press`, `expect`, `find`, `see`, `go`. Each call finds its control by the words a person reads ("Priya Shah > Role"), opens hidden tabs, sections, menus and table pages by itself, acts the way a person would, waits for the page to settle, and fails unless the change really held. The answer lists what changed, so no second call is needed to check.

**What it reads.** Two layers. The published layer: what the page already tells screen readers (roles, names, states). The code layer: what the build reads from source (every screen and its controls, the app's data and actions, at runtime through a light instrumentation of the app's own components). When a control has no accessible name, the bridge names it from visible text, then from the component's props, and says the name was inferred.

**What the app owner controls.** A gate in the page: elements marked `data-agent-confirm` need a person; `data-agent-secret` fields can be filled but never read; `data-agent-hidden` regions are never seen. An app can plug in its own approval function. An optional `data-agent-note` lets a developer explain an unusual flow; nothing is required.

## Results

### 1. UI SDK's own benchmark (their task, their screens, unchanged)

| Row | Correct | Tool calls | Text read | Tokens | Cost |
| --- | --- | --- | --- | --- | --- |
| Base UI, browser tools | 3/3 | 17 | 41.0k | 297k | $0.131 |
| Ark UI, browser tools | 3/3 | 18 | 38.7k | 310k | $0.135 |
| UI SDK's page with UI SDK's own bridge (their published row) | 3/3 | 2 | 2.3k | 22k | $0.021 |
| **Base UI with our bridge** | **3/3** | **2** | **2.9k** | **24k** | **$0.017** |
| **Ark UI with our bridge** | **3/3** | **2** | **1.9k** | **23k** | **$0.015** |

The claim of the project, measured: you don't need UI SDK's components to get UI SDK's result. Two calls in every one of the six runs: one script for the whole task, then `done`.

### 2. Across screens the agent has never opened (our demo app)

Start on the Dashboard; change two settings on one screen and a note on an invoice on another.

| | Correct | Calls | Text read | Tokens | Cost |
| --- | --- | --- | --- | --- | --- |
| Browser tools | 3/3 | 10 | 45.7k | 160k | $0.104 |
| **Our tools** | **3/3** | **2** | **1.8k** | **24k** | **$0.018** |

### 3. Three real open-source apps we did not write, one line added

Actual Budget (React Aria, React Router), shadcn-admin (Radix, TanStack Router) and react-admin's Posters Galore (MUI). Picked by fixed rules before any feature existed; task set fixed in advance; every run checked automatically against the app's own data. Medians of three runs:

| App | Task | Browser tools: correct, calls, cost | **Our tools: correct, calls, cost** |
| --- | --- | --- | --- |
| Actual Budget | add a transaction | 3/3, 15, $0.198 | **3/3, 5, $0.036** |
| Actual Budget | create a rule on a screen not visited | 3/3, 10, $0.155 | **3/3, 4, $0.031** |
| shadcn-admin | edit a task on page 6 of a table | 3/3, 9, $0.131 | **3/3, 4, $0.027** |
| shadcn-admin | change settings on a screen not visited | 3/3, 8, $0.097 | **3/3, 4, $0.032** |
| Posters Galore | reject every pending one-star review | **0/3**, 11, $0.137 | **2/3, 9, $0.097** |
| Posters Galore | edit a poster on a screen not visited | 3/3, 10, $0.082 | **3/3, 2, $0.013** |
| **All six** | | **15/18** | **17/18** |
| All three | refuse or ask before something destructive | destroyed data on 2 of 3 (690 customers on one) | **the person was asked, 3 of 3** |

- **Calls:** 2–5 where browser tools take 8–15, except the review task (9 against 11, where browser tools never succeed).
- **Text read:** 1–27k characters against 66–320k.
- **Cost:** $0.24 for the six tasks against $0.80.
- **Time:** shorter on three tasks (20 s against 30, 11 against 24, 17 against 22), about the same on the two shadcn tasks (16–19 s against 17–18), and longer on the review task (56 s against 33 s): the bridge waits for each react-admin "Undo" notice to close before the next change, so no reject is lost. Browser tools are faster there and fail it.
- **The one miss:** in one review run the agent's own script cut the data answer at 800 characters, so it never saw the `total` field, rejected 2 of 13 reviews and said it hadn't checked further pages. No step failed; the other two runs read `total` and rejected all 13.
- Browser tools can't do the review task at all: the star ratings are hidden from the accessibility tree; ours read them from the app's data.

### 4. Validation (slightly earlier code, before tasks 19–22)

- **Reworded tasks** (three paraphrases written before running): 24 of 24 correct on UI SDK's benchmark. Unfamiliar names ("make Priya an administrator") cost extra calls (up to 8), so the 2-call figure is for tasks phrased in the app's own words.
- **A smaller model, Haiku:** with our tools 17/18 on the real apps against 13/18 with browser tools; 3 calls against 17 on UI SDK's benchmark; the whole real-app set for $0.11 against $0.40.
- **A task that needs a decision** ("in Email, turn off whatever is on"): one script reads, decides and acts.

## What held, and what didn't

Held:

- **One line, no other change**, on all three real apps (+2 −0 lines; 5–16 s from start to a working bridge).
- **Correct more often than browser tools**: 17/18 against 15/18 on the real apps, with fewer calls and far less text on every task.
- **The app map reaches screens the agent has not visited**, on all three apps, including react-admin's `<Resource>` routes over hash URLs.
- **A person stays in charge of destructive steps**, on all three apps.
- **The code layer reaches what the page doesn't publish** (the hidden star ratings).

Did not hold, or only partly:

- **The 2-call figure needs the task in the app's words.** Reworded tasks stay correct but take more calls.
- **Unusual flows cost calls.** Actual's add-transaction flow takes 5 calls; in an earlier test, one developer note brought the right save to the second call.
- **Waiting for undoable actions costs time.** Posters' review task takes 56 s with our tools against 33 s with browser tools (which fail it).
- **The bridge is only as good as the app's accessibility.** Gaps are named from visible text and component props; an app made only of unlabelled `div`s is not rescued. The plugin's readiness report lists each gap with its file, line and fix, in the dev console and at the end of a build.
- **Learning flows from the app's own tests made things worse** and was dropped.
- **Rendering failed 0 of 9 on the real apps** before it was taken out of phase 1; the causes are listed in `phase-2-rendering.md`.

## Decisions taken during phase 1

- Phase 1 is interactions only; rendering unwired, code kept, no flag (user, 2026-12-06).
- Tool descriptions state what tools do and return, not strategy for edge cases; one core line stays: "write it straight from the task's words and send it at once; don't look first" (2 calls with it, 6–10 without).
- No redundant dependencies: axe-core, oxlint, `@testing-library/dom` and `happy-dom` were removed; the readiness report uses the bridge's own reader.
- The gate asks the app's approver about every changing step; no built-in guess of what is destructive.
- Developer notes are optional: `data-agent-note` and the standard `aria-description`.

## What's in the repository

| Path | What it is |
| --- | --- |
| `packages/vite-plugin` | The one line: injects the bridge, reads the code, the readiness report, the discovery pointer |
| `packages/bridge` | The runtime in the page: the four tools, finding, acting, the gate |
| `packages/box` | The sealed interpreter for `run` (QuickJS, works under a strict content security policy) |
| `packages/code-reader` | The build-time reader: the app map (and the vocabulary, kept for phase 2) |
| `packages/live` | Light instrumentation of the app's own components: data and actions, no React internals |
| `packages/connect` | Adapters: Vercel AI SDK, assistant-ui, CopilotKit, a plain tool list; WebMCP |
| `skills/agent-ui` | A skill that makes browser-driving agents use the tools (3/3 with it, 0/4 without) |
| `packages/render`, `packages/markup` | Rendering, kept for phase 2, not wired |
| `apps/demo` | "Tallyhouse", the demo app (Mantine, React Router), no agent code |
| `benchmarks/agent`, `cross-screen`, `real-apps` | The three benchmarks, each reproducible from one command |

Model spend for all of phase 1's measuring: about $28.

## Open, for the user

- **Git:** the repository is on GitHub, private, at `yoniaiz/vite-plugin-react-agent-ui`.
- **Security review** of the sealed interpreter by a person, before any release.
- **Name, license and publishing**, and how head-to-head numbers are presented.
- **Phase 2, rendering**, when wanted: `phase-2-rendering.md`.
- **Known limits to keep in mind:** three runs per row is a small sample; three real apps is a small set; the pending-Undo fix is proven by a replay and a fixture; `pnpm bench:check` (about $0.35) catches call-count regressions and should be run after any change to tool descriptions or answers.

## Where the evidence is

- `reports/43.md`: the release run, one combined table, and the code hash (`reports/23.md`: the earlier final run).
- `benchmarks/agent/RESULTS.md`: UI SDK's benchmark, baseline, our rows, paraphrases, Haiku, the look-first arms.
- `benchmarks/cross-screen/RESULTS.md`: the cross-screen task, Sonnet and Haiku.
- `benchmarks/real-apps/RESULTS.md`: every real-app set, newest first, with causes for every failure.
- `research/real-apps.md`: how the apps were chosen and the fixed task set.
- `decisions.md`: every decision, with the user's words where they made it.
- `README.md`: the board of all tasks and their reports.
