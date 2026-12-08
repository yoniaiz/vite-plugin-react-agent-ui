# Agent runs, 2026-12-07

One run per pattern, Claude Code CLI 2.1.337 (Claude Code), model sonnet (claude-sonnet-5-5), through the page's own tools (the real-apps harness's `runAgent`). Spent $0.053 of $0.6.

| Pattern | Screen | Correct | Calls | Cost | Time | Failed checks | Agent's last message |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | tables-mui-x | yes | 3 | $0.024 | 15 s |  | Succeeded, using 3 tool calls (not counting `done`). I made one extra call because the first sort press sorted ascending. - Order 1002's amount is now 250. - Orders 1003 and 1007 are selected. - Order 1046 is archived (Archived shows yes). - The table is sorted by Amount, highest first. The top row is 489. I didn't re-read the checkboxes or the 1002 amount after the sort. The first call's output c |
| 2 | tables-tanstack | yes | 3 | $0.029 | 13 s |  | The task probably succeeded, but I didn't confirm every part. I made 3 tool calls, counting `done`, plus one script that failed partway. - **Estimate:** TASK-8004 now reads 12. - **Selection:** TASK-8002 and TASK-8005 are selected. - **Archive:** TASK-8047's row now shows "Yes". I assumed that column means archived, and I didn't check what the column is. - **Sort:** I pressed the Title header once |
