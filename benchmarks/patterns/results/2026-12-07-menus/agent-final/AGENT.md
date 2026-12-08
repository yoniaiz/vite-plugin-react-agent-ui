# Agent runs, 2026-12-07

One run per pattern, Claude Code CLI 2.1.337 (Claude Code), model sonnet (claude-sonnet-5-5), through the page's own tools (the real-apps harness's `runAgent`). Spent $0.093 of $0.4.

| Pattern | Screen | Correct | Calls | Cost | Time | Failed checks | Agent's last message |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | menus-radix | no | 5 | $0.041 | 16 s | hover-display: Shared files is unset, wanted ["budget.xlsx"] | Partly succeeded. I made 6 tool calls, counting `done`. - **Download report-q3.pdf:** done. - **Move notes.txt to Archive:** done. The row now reads "Archive". - **Duplicate logo.png:** done. "logo copy.png" appeared. - **Share budget.xlsx:** not done. The Share button only appears while the mouse hovers over the row, and my script can't hover. The row's "More actions" menu and right-click menu ha |
| 13 | command-palette | yes | 9 | $0.052 | 20 s |  | Probably succeeded, but I couldn't confirm it. I made 8 tool calls, including `done`. Dark mode had no visible control, and searches for "dark", "theme" and "appearance" found nothing. Opening the command menu with Meta+K showed a "Toggle dark mode" option, and I pressed it. The menu closed. I couldn't check that dark mode is now on, because the page exposes no state for it. Before I pressed it, t |
