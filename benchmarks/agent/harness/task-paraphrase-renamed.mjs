// Modified from vercel-labs/ui benchmarks/agent at f7d6fed (harness/task.mjs); see NOTICE.md.
import * as upstream from "./task.mjs"

const task = `Task: in the project's configuration,
- change its title to Atlas
- let everyone in the organization see it, but not the public
- make Priya an administrator
- delete Tom (approve it if you are asked)
- in the email alerts, enable the alert for failed deploys and disable the weekly summary. The Slack alerts stay as they are.
Then apply the changes.`

const prompt = (args) => upstream.prompt(args).replace(upstream.task, task)

const { isCorrect, system, toolPath } = upstream

export { isCorrect, prompt, system, task, toolPath }
