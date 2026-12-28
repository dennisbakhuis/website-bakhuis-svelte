# The /goal command for the dive log journeys

Start Claude Code in `~/repos/website-bakhuis-svelte` on the branch `feature/journeys`, in auto mode, and paste the command below. It does the setup, then repeats test, fix and retest until every flow passes and both map editors meet `EDITORS.md`.

- **Options:** `safari free=yes` only when the Mac can be left alone; without it desktop Safari is left out and reported as not tested. The tests run on an iPhone 15 Pro; change the model if you want another. `force=all` tests everything again.
- **To go on later**, in a new session or after a limit: paste the same command. It continues from the recorded state.
- **After it ends:** read the final report, decide what waits for you, then merge and release yourself. Nothing is pushed or released by the goal.
- The limits (10 cycles, 150 turns) are guesses. Change them as you like.

```text
/goal The dive log journeys pass: every documented flow has a valid clean pass, no bug is open, and the map editor and the route editor are easy, efficient and intuitive on an iPhone in Safari, as measured in docs/flows/EDITORS.md. Options: lanes=chrome,ios; safari free=no; iphone model=iPhone 15 Pro; force=none. Read docs/flows/SAFETY.md first, then docs/flows/TEST-CYCLE.md, and the files it names for the stage you are in. You know nothing of earlier sessions: start from "pnpm journeys status" if it exists, else from stage 1 of docs/flows/SETUP.md. Finish the setup, then repeat docs/flows/CYCLE.md: run what changed, fix what docs/flows/FIXING.md allows, improve the two editors as docs/flows/EDITORS.md says, run again. Don't stop between stages or cycles and don't ask me questions on the way; record your choices in the log.

MET only when your latest message contains the output of "pnpm journeys status", run after the last change, and the final report from CYCLE.md (with the editors' action counts before and after and their first-use results), and ends with one of these lines: "GOAL MET" with "STATUS: MET" in that output; "WAITING FOR DENNIS" with "STATUS: WAITING" in that output and a recommendation for each waiting item; or "BLOCKED: <cause>" with what you tried and what you need (the status output may be missing if the command does not exist yet). A finished stage, a finished cycle or "STATUS: OPEN" is not the end: keep going.

Constraints: every rule of SAFETY.md holds; send nothing to dennisbakhuis.nl or dev.dennisbakhuis.nl; never touch the real content, media or commons, or the checkout ~/repos/divelog; commit locally on feature/journeys only, never push, tag, release, merge or open a PR; never edit state.json by hand, turn a "run" into a "skip", loosen a check or remove a test to get a pass; leave the instruction files (SAFETY, TEST-CYCLE, SETUP, CYCLE, FIXING, EDITORS, SELECTION, SUBAGENTS, GOALS) as they are; shut down the stack and the simulator before you end.

Bounds: after 10 CYCLES or 150 TURNS in this session, or two cycles in a row without progress, finish the step you are in, print the status and the final report, and end with "BLOCKED: limit reached".
```
