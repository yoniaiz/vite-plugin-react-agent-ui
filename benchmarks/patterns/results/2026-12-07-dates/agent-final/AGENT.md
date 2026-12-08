# Agent runs, 2026-12-07

One run per pattern, Claude Code CLI 2.1.337 (Claude Code), model sonnet (claude-sonnet-5-5), through the page's own tools (the real-apps harness's `runAgent`). Spent $0.017 of $0.15.

| Pattern | Screen | Correct | Calls | Cost | Time | Failed checks | Agent's last message |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | dates-mantine | yes | 2 | $0.017 | 11 s |  | The task succeeded. I made 2 tool calls to the page: one `run` script and then `done`. All four values read back correctly: - **Birthday:** it shows "12/04/1990", which I take to be day/month format for 12 April 1990. - **Due date:** February 14, 2027. - **Vacation:** July 1, 2027 – July 14, 2027. - **Reminder time:** 09:30. The task named no save step, so I didn't press a save button. Nothing wen |
