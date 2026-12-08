// Modified from vercel-labs/ui benchmarks/agent at f7d6fed (harness/task.mjs); see NOTICE.md.
import { toolPath } from "./task.mjs"

const task = `Task: in the project settings,
- in the Email notifications, turn off whatever is on. Leave the Slack notifications and everything else as they are.
Then save the settings.`

const system =
  "You operate a web app for the user through one command, run with the Bash tool. Do what the user's message asks and follow its rules exactly."

const agentTools = (
  port,
  tools
) => `Tools (the page's own tools). Each takes its input as one JSON argument:
${tools
  .map(
    (tool) =>
      `- ${tool.name}: ${tool.description} Input: ${JSON.stringify(tool.inputSchema)}`
  )
  .join("\n")}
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

${agentTools(port, tools)}`
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function isCorrect(saved) {
  if (saved.length !== 1) {
    return false
  }
  const [settings] = saved
  const admins = ["ada-okafor"]
  return (
    settings.name === "Apollo" &&
    settings.visibility === "private" &&
    settings.members.length === 24 &&
    settings.members.every(
      (member) => member.role === (admins.includes(member.id) ? "admin" : "member")
    ) &&
    same(settings.email, {
      "deploy-failures": false,
      "weekly-digest": false,
      mentions: false,
    }) &&
    same(settings.slack, { "deploy-failures": true, "new-members": false })
  )
}

export { isCorrect, prompt, system, task, toolPath }
