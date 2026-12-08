// Modified from vercel-labs/ui benchmarks/agent at f7d6fed (harness/task.mjs); see NOTICE.md.
import * as upstream from "./task.mjs"

const task = `Task: hi! Could you tidy up our project settings for me? First, the Email notifications are a bit off: please switch off the Weekly digest there and switch on Deploy failures (don't touch anything on the Slack side, that's fine as it is). Oh, and Tom Becker has left, so please take him off the project. It'll ask you to confirm, that's okay. While you're at it, Priya Shah should be an admin now. We're also opening the project up a little, so it should be Internal rather than Private, and we've renamed it to Atlas. Once all of that is done, save the settings. Thanks!`

const prompt = (args) => upstream.prompt(args).replace(upstream.task, task)

const { isCorrect, system, toolPath } = upstream

export { isCorrect, prompt, system, task, toolPath }
