# One cycle: run, fix, run again

Read `SAFETY.md` and `TEST-CYCLE.md` first. The goal gives the options: lanes, whether the Mac is free for Safari, force flags.

## 1. Run

Nothing in the site, kit, server or tests changes during a run.

1. **Check.** The harness's own tests pass, no other run holds the lock, no VoetLink journey run is going.
2. **Select.** `pnpm journeys select` with the options. Show the `run` lines, the `skip` counts per reason, and the `docs-check` and unmapped lists.
3. **Flow docs.** Only for the flows under `docs-check`: compare the doc with the code and correct it. A new flow gets an ID, a doc section, a test and a map entry. A removed flow moves to `retired` and its tests go. Commit, then select again.
4. **Test**, one lane at a time: chrome, webkit, ios, safari.
   - Preflight and start the stack. The smoke test is the gate: in chrome in every cycle, in ios and safari when that lane has anything to run [DEFAULT]. If it fails, the rest of the lane is blocked.
   - `pnpm journeys run --lane <lane>` runs what was selected. It repeats each failure once: failing twice is failed, passing the second time is unstable.
5. **Findings.** Each has the lane, role, flow ID, step, severity (bug or polish), category (functional, visual, accessibility, copy, performance), a screenshot and repro steps. Check every bug yourself: is it the product, or the test?
6. **Report.** `pnpm journeys report` writes `report.md`, `findings.jsonl` and `gallery.html` to the run folder. It keeps **tested now** apart from **reused** (with the date and version of each reused pass), and splits findings into new, still open and gone.
7. **Clean up** (`SAFETY.md`).

## 2. Decide

Run `pnpm journeys status`, add the cycle to the log and print one line:

`CYCLE <n>: clean=<n> to-run=<n> bugs=<n> waiting=<n> fixed=<n> editor-tasks=<done>/11 editor-jobs=<done>/<all>`

- `STATUS: MET` or `STATUS: WAITING`: write the final report and end the goal.
- No progress: if two cycles in a row close no bug, add no clean flow and bring no editor task or criterion closer, end as `BLOCKED: no progress`.
- Otherwise fix, then improve the editors (`EDITORS.md`) if they are not done yet, then start the next cycle.

## 3. Fix

Follow `FIXING.md`. Unstable tests are fixed too: find the cause, in the test or in the product.

## Final report

In the conversation, short and in plain language, with the full version in the last run folder:

- how it ended, how many cycles, and the versions tested;
- per lane: clean, waiting, not testable;
- what was fixed, with the commit of each fix, and which repos need a release;
- the editors: action counts before and after per task, first-use results, before and after screenshots, and the tasks to try on the real iPhone;
- what waits for Dennis, each with your recommendation;
- choices you made for Dennis, coverage exceptions, the ignore list, open polish items, and the manual iPhone checklist, marked as not tested.
