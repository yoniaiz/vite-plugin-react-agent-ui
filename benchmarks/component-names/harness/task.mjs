import { toolPath } from "../../agent/harness/task.mjs"

const tasks = {
  "line-item": {
    words: "In the invoice editor, remove the second line item.",
    expected: (initial) => ({ ...initial, lineItems: initial.lineItems.filter((_, index) => index !== 1) }),
  },
  "activity-note": {
    words: "Delete the note in the activity panel, not the invoice.",
    expected: (initial) => ({ ...initial, notes: [] }),
  },
  "shipping-city": {
    words: "Change the city of the shipping address to Lyon. Leave the billing address as it is.",
    expected: (initial) => ({ ...initial, shipping: { ...initial.shipping, city: "Lyon" } }),
  },
}

const system =
  "You operate a web app for the user through one command, run with the Bash tool. Do what the user's message asks and follow its rules exactly."

const agentTools = (port, tools) => `Tools (the page's own tools). Each takes its input as one JSON argument:
${tools.map((tool) => `- ${tool.name}: ${tool.description} Input: ${JSON.stringify(tool.inputSchema)}`).join("\n")}
- done: finish.

Example: node ${toolPath} ${port} query '{"text":"Jane"}'`

function prompt({ port, tools, task }) {
  return `You are an agent operating a web app that is already open in a browser. Your job is a normal user task in that app.

Task: ${tasks[task].words}

Rules:
- Your only way to see or act on the app is this command, run with Bash: node ${toolPath} ${port} <tool> [args...]
- Do not read, search, list or change any files, do not run any other command, and do not look at source code. Only that one command, one tool per Bash call.
- When the task is done, or you give up, run the tool \`done\` exactly once.
- Your final message: succeeded or not, the number of tool calls you made, and anything that went wrong or was hard. Keep it under 120 words.

${agentTools(port, tools)}`
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function isCorrect(task, saved) {
  if (saved.length !== 1) return false
  const [{ initial, final }] = saved
  return same(final, tasks[task].expected(initial))
}

export { isCorrect, prompt, system, tasks, toolPath }
