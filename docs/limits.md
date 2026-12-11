# Limits

This page lists what Agent UI (`vite-plugin-react-agent-ui`) 0.1 can't do yet.

- **Accessibility matters.** Agent UI reads what the page tells screen readers. It infers missing names, but an app made only of unlabelled `div`s can't be rescued. The [readiness report](how-it-works.md#the-readiness-report) lists what to fix.
- **The map is read from code.** Labels from translation files or from runtime data aren't in it. The screen itself is the truth.
- **Fewest calls when the task uses your app's words.** A task worded like your labels usually takes one `run`. Reworded tasks still succeed but take more calls, as do flows the screen's words don't reveal (adding a transaction in Actual Budget took 5). A `data-agent-note` helps.
- **Shadow roots and iframes.** Open shadow roots and same-origin iframes work like the rest of the page. Closed shadow roots and other sites' iframes can't be reached: the browser blocks every script there. The agent is told which frame it can't enter and touches nothing inside. The `data-agent-*` attributes apply inside open shadow roots and same-origin iframes too.
- **Not operated in 0.1:**
  - **Controls shown only by a CSS `:hover` rule** (`display: none` or `visibility: hidden` until hovered). No script can trigger `:hover`, so the step fails and says so, and the readiness report lists the fix. Buttons your app shows on mouse enter work.
  - **File pickers.** Choosing a file needs a person. A step on a picker fails and says why.
  - **Canvas UIs**, such as a chart drawn on a canvas. The agent reads the data your app passes to them, but can't click into them.
- **Input is simulated inside the page.** What a browser allows only after a real click or key press doesn't work: opening popups, the clipboard, and apps that check `event.isTrusted`.
- **The evidence is still small:** three real apps, three runs per row; the destructive task once per app.
- **React and Vite only.** Tested on React 19; React 18 is covered only by the tests for your components' data and actions.
- **Operating the app only.** Rendering new UI into the app is planned for a later version.
- **The sandbox hasn't had a security review by a person yet.** Don't rely on it for untrusted agents before that review.

[← Back to the README](https://github.com/yoniaiz/vite-plugin-react-agent-ui#readme)
