# Security

## Reporting a vulnerability

Please do not open a public issue for a vulnerability. Report it privately:

- through GitHub's private vulnerability reporting on this repository (Security → Report a vulnerability), or
- by email to `<SECURITY_CONTACT>`.

Say what an attacker can do, the steps or a test that shows it, and the version or commit. Please give us a reasonable time to fix it before you publish.

## What is in scope

The threat this project defends against is an agent that was tricked by text on a page (prompt injection) into doing something the person did not ask for, and a page script that calls `window.agentUI` directly.

- **The sealed box** (`packages/box`). An agent's `run` script runs in QuickJS, compiled to plain JavaScript. It may call only the functions handed to it: no `window`, `document`, network, storage or timers. Any way out of the box, or a way to reach a host object through values passed in or out, is in scope. So is a script that hangs or exhausts the page past its budgets.
- **The gate** (`packages/bridge`). Every step that changes something passes one gate: the marks and the app's approval function. A changing step that runs without passing it is in scope.
- **The marks.** `data-agent-confirm` (needs a person), `data-agent-secret` (can be filled, never read; password, card and one-time-code fields are secret automatically) and `data-agent-hidden` (never seen). A way to act on a confirm-marked control without approval, to read a secret value, or to see inside a hidden region is in scope, whatever the path (find results, page data and actions, errors, change logs, `subscribe`, undo, preview).
- **What the plugin ships.** Development-only output (the readiness report, source paths) reaching a production build, or anything left in the build with `enabled: false`.

Out of scope: what an agent can do on a page without marks or an approver. That is by design the same as what browser tools can do today (see "What the app owner controls" in the [README](README.md)). Also out of scope: the benchmark harnesses and the demo apps, which are not shipped.

## Current state

Phase 1 is pre-release.

- The box was chosen and tested against escapes when it was built: [`specs/agent-ui/research/closed-box.md`](specs/agent-ui/research/closed-box.md) has the design, the escape tests and the known limits.
- An adversarial review and stress test of the box, the gate, the marks and the bridge by a coding agent (task 26) writes its threat model, every attack tried and its result to [`specs/agent-ui/research/security-review.md`](specs/agent-ui/research/security-review.md).
- **No person has reviewed the sealed box yet.** Do not rely on it for untrusted agents before that review.
