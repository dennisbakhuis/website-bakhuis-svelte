# Fixing bugs

Fix between runs, never during one. Bugs first, worst first. Fix polish only when it is small and clearly right; the goal doesn't need it.

## You may fix

Bugs in the site, the kit, the server, the harness and the journeys: something fails, shows wrong data, can't be reached or used on a laptop or iPhone, or breaks accessibility.

## Approved by Dennis on 2026-12-28

Build these with tests, as early as the harness allows. They are part of the goal: log each as an open bug until its journey passes.

- **Copy a commons map.** On a map that belongs to the commons, "Edit" says so before any drawing starts and offers "Make my own copy". The copy is a personal map of that site, opens in the editor and is shown first; the commons map stays as it is. "Delete" is not offered on a commons map. Routes already drawn on the commons map keep working.
- **Safer Subsurface import.** A dive in the file is matched to a dive in the log only when the number and the date and time agree (choose a margin for clock differences and time zones, and say which in the log). When only the number agrees, the preview shows both dives and nothing is attached unless Dennis picks that match himself.

## Waits for Dennis

Record it with your recommendation, mark the finding `waiting`, and go on with the rest:

- a change to what a feature does, to its text or to its design beyond the bug itself; removing a feature. The layout, controls, gestures and wording of the two map editors are excepted: see `EDITORS.md`;
- the log's file format, except the optional fields `EDITORS.md` names, or anything that converts or deletes data;
- sign-in, permissions, security headers, captcha and rate limits, except the geolocation header named in `SETUP.md`;
- a new or upgraded dependency in the site, kit or server;
- a bug you failed to fix in three different attempts, or one where the right behaviour is unclear.

## How

1. Reproduce the bug and find its cause before changing anything.
2. Add a test that fails because of it in the repo's own unit tests where that is possible. The journey that found it counts too.
3. Make the smallest fix, in the repo where the cause is: kit and server in `~/repos/divelog-journeys`, never a workaround in the site.
4. Run that repo's own tests, lint and type checks. All must pass. The kit's `types:check` reads a running server, by default Dennis's own on 8300: give it the worktree's API with `--file <openapi.json>`.
5. One commit per bug, saying what was wrong and why this fixes it.
6. Have the review agent check the fixes and every changed test before the next run. It looks for looser checks, removed steps, and fixes that hide the symptom.

Change a journey's expectation only when the test was wrong. Say so in the commit, with the code or doc that proves it.

Don't mark a bug as fixed yourself: it closes when its flow passes in the next run.
