// Modified from vercel-labs/ui benchmarks/agent at f7d6fed (harness/task.mjs); see NOTICE.md.
import * as upstream from "./task.mjs"

const task = `Task: project settings. Name: Atlas. Visibility: Internal. Priya Shah: admin. Tom Becker: remove (confirm). Email: Deploy failures on, Weekly digest off. Slack: unchanged. Save.`

const prompt = (args) => upstream.prompt(args).replace(upstream.task, task)

const { isCorrect, system, toolPath } = upstream

export { isCorrect, prompt, system, task, toolPath }
