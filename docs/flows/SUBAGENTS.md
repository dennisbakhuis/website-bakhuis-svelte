# Subagents

You are the lead: you own the plan, the shared harness, the safety rules and the final report. Use subagents where work is truly independent, at most four at a time.

| Work                                                                         | Who                                               |
| ---------------------------------------------------------------------------- | ------------------------------------------------- |
| Stage 2: draft the flows, one agent per role                                 | Sonnet                                            |
| Stage 2: review the flows against the code                                   | Opus, new agent                                   |
| Stage 3: isolated stack, preflight, Safari and iOS drivers, selection script | you, or one Opus agent if it is large             |
| Stage 4: write journeys and their flow map entries, one agent per act        | Sonnet                                            |
| Stage 4: review the harness, the safety checks and the flow map              | Opus, new agent                                   |
| Cycle: check flow docs for the flows `select` lists, one agent per role      | Sonnet                                            |
| Cycle: run the lanes                                                         | you, one lane at a time                           |
| Cycle: sort findings, remove duplicates, check repro steps                   | Sonnet; you check every bug yourself              |
| Cycle: fix bugs that don't touch the same files                              | Sonnet, one agent per group of bugs, own worktree |
| Cycle: review the fixes and every changed test                               | Opus, new agent                                   |
| Editors: design review                                                       | Opus, new agent                                   |
| Editors: design and build the improvements                                   | Opus for the design, Sonnet for contained parts   |
| Editors: first-use test                                                      | Sonnet, a new agent per task and attempt          |

- Move a task from Sonnet to Opus only when Sonnet got it wrong or it needs real design work. Say so when you do.
- Each brief states the goal, the files to read (`SAFETY.md` first, then the section of these docs that covers the task), the files it may change and what "done" means. Point to the files; don't retype them. Subagents don't start their own subagents.
- Give reviewers the code and the docs, never your conclusions.
- Agents that write code in parallel each get their own git worktree and never edit the same file. Only you change shared harness code and the state, and only you merge.
- An agent that needs the stack asks you.
- Check a subagent's result (diff, test output, a few claims against the code) before you build on it.
