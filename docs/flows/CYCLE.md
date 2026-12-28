# Repeat cycle

Read `SAFETY.md` and `TEST-CYCLE.md` first; `SUBAGENTS.md` only if you delegate. The goal gives the options: lanes, whether Safari is free, force flags.

1. **Check.** The harness exists and its own tests pass, no other cycle holds the lock, no VoetLink journey run is going. Otherwise: blocked.
2. **Select.** Run `pnpm journeys select` with the options. Show every `run` line, the `skip` counts per reason, and the `docs-check` and unmapped lists.
3. **Flow docs.** For the flows under `docs-check` only: compare the doc with the code and correct it. A new flow gets an ID, a doc section, a test and a map entry. A removed flow moves to `retired` and its tests go. Commit, then select again. If more than 5 flows [DEFAULT] need a new or rewritten test, stop and report instead.
4. **Run**, one lane at a time: chrome, ios, safari.
   - Preflight and start the stack. The smoke test is the gate: it runs in chrome in every cycle, and in safari and ios when that lane has anything to run [DEFAULT]. If it fails, the lane's flows are blocked.
   - `pnpm journeys run --lane <lane>` runs what was selected. It repeats each failure once: failing twice is failed, passing the second time is unstable.
   - If the safari lane is selected but Dennis has not said the Mac is free, record its flows as blocked.
5. **Findings.** Each has the lane, role, flow ID, step, severity (bug or polish), category (functional, visual, accessibility, copy, performance), a screenshot and repro steps. Check every bug yourself.
6. **Report.** `pnpm journeys report` writes `report.md`, `findings.jsonl` and `gallery.html` to the run folder and prints `CYCLE COMPLETE selected=<n> recorded=<n>`. Show in the conversation:
   - the versions tested and the run folder;
   - **Tested now**: per lane passed, failed, unstable, skipped, blocked, not testable;
   - **Reused, not run**: per lane the count, and per flow the date and versions of the pass it rests on;
   - findings: new, carried over (with the date found), gone after a retest; ranked, bugs first;
   - unmapped files, map gaps, doc changes, what was not tested and why.
7. **Clean up** (`SAFETY.md`), then end with `STOP 5: CYCLE REPORT` and wait for decisions.

The cycle is complete when every selected flow has a recorded result, whatever that result is. It does not need zero findings. Fixes are made outside the cycle; a fix changes the code, so the next cycle tests it again.

If nothing changed, steps 2, 4 (smoke in chrome only) and 6 are the whole cycle, and the report says: no changes since `<date>`, all results reused.
