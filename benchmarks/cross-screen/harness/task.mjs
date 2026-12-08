import { toolPath } from "../../agent/harness/task.mjs"

const task = `Task:
- in the Slack notifications, turn on Weekly digest and turn off Deploy failures. Leave the Email notifications as they are.
- on the invoice INV-1009, set the note to "Called customer" and save the invoice.`

const system =
  "You operate a web app for the user through one command, run with the Bash tool. Do what the user's message asks and follow its rules exactly."

const browserTools = (port) => `Tools (browser tools):
- snapshot: the page's accessibility tree, with a ref like [ref=e10] on each element.
- click <ref>: clicks that element. Returns the new snapshot.
- type <ref> <text>: fills a text field with the text, replacing what's there. Quote text with spaces. Returns the new snapshot.
- press <key>: presses a key on whatever has focus, like Enter, Escape, ArrowDown, Home, End or Tab. Returns the new snapshot.
- done: finish.

Example: node ${toolPath} ${port} click e10`

const agentTools = (port, tools) => `Tools (the page's own tools). Each takes its input as one JSON argument:
${tools.map((tool) => `- ${tool.name}: ${tool.description} Input: ${JSON.stringify(tool.inputSchema)}`).join("\n")}
- done: finish.

Example: node ${toolPath} ${port} query '{"text":"Jane"}'`

function prompt({ port, tools }) {
  return `You are an agent operating a web app that is already open in a browser. Your job is a normal user task in that app.

${task}

Rules:
- Your only way to see or act on the app is this command, run with Bash: node ${toolPath} ${port} <tool> [args...]
- Do not read, search, list or change any files, do not run any other command, and do not look at source code. Only that one command, one tool per Bash call.
- Check that everything really has the right value before you save.
- When the task is done, or you give up, run the tool \`done\` exactly once.
- Your final message: succeeded or not, the number of tool calls you made, and anything that went wrong or was hard. Keep it under 120 words.

${tools ? agentTools(port, tools) : browserTools(port)}`
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

const INVOICE = "1009"

function isCorrect(saved) {
  if (saved.length !== 1) return false
  const [{ initial, final }] = saved
  const notifications = structuredClone(initial.notifications)
  notifications.slack.weeklyDigest = true
  notifications.slack.deployFailures = false
  const invoices = initial.invoices.map((invoice) => (invoice.id === INVOICE ? { ...invoice, note: "Called customer" } : invoice))
  return (
    same(final.notifications, notifications) &&
    same(final.invoices, invoices) &&
    same(final.team, initial.team) &&
    same(final.profile, initial.profile) &&
    same(final.customers, initial.customers)
  )
}

export { isCorrect, prompt, system, task, toolPath }
