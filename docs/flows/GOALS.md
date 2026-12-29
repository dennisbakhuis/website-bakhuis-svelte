# The /goal commands for the dive log

## 1. All journeys

Start Claude Code in `~/repos/website-bakhuis-svelte` on the branch `feature/journeys`, in auto mode, and paste the command below. It does the setup, then repeats test, fix and retest until every flow passes and both map editors meet `EDITORS.md`. It was met on 28 December 2026; for the editors use the second goal.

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

## 2. The two editors, on every device

Makes the map editor and the overlay editor work for every job in `EDITOR-JOBS.md`, on the iPhone and the Mac. Paste it in a new session in `~/repos/website-bakhuis-svelte`, in auto mode.

- **When:** after the release of what is on `feature/journeys` is prepared, and with no other session working in either repo. It works on its own branch, `feature/editors`.
- **Before you start:** read `EDITOR-JOBS.md` once. Strike what you never want and change a step you would do differently: it is built as written there.
- **By pasting it you approve** new optional fields in the files of dives and maps, as listed under "What you may change" in `EDITORS.md`. Your existing files stay as they are.
- **Options:** `safari free=yes` when you leave the Mac alone, for the short list in real Safari.
- **To go on later:** paste the same command. The limits (15 cycles, 250 turns) are guesses.

```text
/goal The map editor and the overlay editor of the dive log are a pleasure on an iPhone in Safari and on a Mac in Safari and Chrome: every job in docs/flows/EDITOR-JOBS.md works on every platform within its Max, overlays stand on their own, and all rules in docs/flows/EDITORS.md hold. Options: lanes=chrome,webkit,ios; safari free=no; iphone model=iPhone 15 Pro; force=none; branch=feature/editors.

Read docs/flows/SAFETY.md first, then TEST-CYCLE.md, EDITORS.md, EDITOR-JOBS.md and the files they name. You know nothing of earlier sessions: start from "pnpm journeys status" and the log. If the branch does not exist, make it from feature/journeys in ~/repos/website-bakhuis-svelte and ~/repos/divelog-journeys; if either has uncommitted work, end as BLOCKED. Follow "Order of work" in EDITORS.md, then repeat CYCLE.md: run what changed, fix, improve, run again. Each cycle, first pick the jobs that get most in Dennis's way. Every bug gets a test that fails without its fix. Don't stop between steps or cycles and don't ask me questions; take the simplest choice for the user and log it.

MET only when your latest message contains, all made after the last change: the output of "pnpm journeys status" with a line per job and platform; the first-use results per story and device; the open points of the design review; and the final report from CYCLE.md with action counts before and after and what I should try myself. It ends with one of: "GOAL MET" with "STATUS: MET" in that output; "WAITING FOR DENNIS" with "STATUS: WAITING" and a recommendation per item; or "BLOCKED: <cause>" with what you tried and need. A finished step, a finished cycle or "STATUS: OPEN" is not the end: keep going.

Constraints: every rule of SAFETY.md holds; send nothing to dennisbakhuis.nl or dev.dennisbakhuis.nl; never touch the real content, media or commons, or the checkout ~/repos/divelog; commit locally on feature/editors only, never push, tag, release, merge or open a PR; existing maps and overlays look the same and an unchanged save leaves the file unchanged; change the file format only as EDITORS.md allows; never edit state.json by hand, raise a Max, drop a job, turn a "run" into a "skip", loosen a check or remove a test to get a pass; leave the instruction files as they are, except the steps and "Today" in EDITOR-JOBS.md; shut down the stack and the simulator before you end.

Bounds: after 15 CYCLES or 250 TURNS in this session, or two cycles in a row without progress, finish the step you are in, print the status and the final report, and end with "BLOCKED: limit reached".
```
