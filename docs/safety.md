# Safety: what you control

This page covers how you limit what agents may do in Agent UI (`vite-plugin-react-agent-ui`). All of it is optional: without it, agents act freely, as they do today with browser tools.

## Attributes

Each one covers the element and everything inside it, including open shadow roots and same-origin iframes inside it.

| Attribute | Effect |
| --- | --- |
| `data-agent-confirm="This deletes the account"` | A step here needs a person. With no approval function, it fails with "needs a person" and the sentence, so the agent tells the person. |
| `data-agent-secret` | Can be filled, never read. |
| `data-agent-hidden` | The agent never sees it. |
| `data-agent-note="Dates are MM/DD/YYYY"` | A note shown to agents with the controls it covers. `aria-description` is shown too. |

Inputs with `type="password"` are secret automatically. So are inputs whose `autocomplete` is `current-password`, `new-password`, `one-time-code`, `cc-number`, `cc-csc`, `cc-exp`, `cc-exp-month` or `cc-exp-year`. Other card fields, such as `cc-name`, need `data-agent-secret`.

## Approval function

```ts
import { getAgentUI } from "vite-plugin-react-agent-ui/client"

getAgentUI()?.setApprover(async (step, { signal }) => {
  if (!step.confirm) return true
  return showApprovalDialog(step.confirm, signal)
})
```

- It sees every step that changes something. `step.confirm` holds the app's sentence for confirm-marked steps.
- Return `true` to allow, `false` to refuse.
- Return `null` when nobody is there to ask. A confirm-marked step then fails with "needs a person"; other steps go ahead.
- A step that waits too long fails: 5 minutes by default, set by `agentUI({ timeout })`.
- With a chat adapter, the adapter sets the approval function. Don't set your own as well.
- `signal` aborts when the agent's turn stops, so you can close your dialog.
- For `act()` calls, `value` is cut at 200 characters and `fullValue` holds all of it.
- WebMCP needs an approval function.

[← Back to the README](https://github.com/yoniaiz/vite-plugin-react-agent-ui#readme)
