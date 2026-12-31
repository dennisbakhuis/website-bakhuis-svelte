# Change-based selection

`pnpm journeys select` decides, per flow and lane, whether it must run or its last pass can be reused. It is a script with its own tests. No agent overrules it towards "skip".

## Rule

A result is reused only if all of this holds. Anything else, any doubt and any read error mean run.

- The last result of that flow in that lane is a clean pass: every step and check passed at the first attempt. Failed, unstable, skipped, blocked, partial and not testable are never reused.
- Its fingerprint is unchanged.
- It is not older than `--max-age <days>`, if that is given [DEFAULT: no limit, unchanged code is not retested]. The report names reused passes older than 30 days and suggests `force=all`, since the flow map can be wrong.
- It is not forced (`--all`, `--flow <id>`) and is not the smoke test.

`--lanes` limits the lanes. A journey test runs when any flow it covers must run; all its flows then get a new result.

## Fingerprint

A hash per flow and lane over:

- **its areas:** the files they match, by content;
- **shared lists:** site and harness shared files for every flow, kit and server shared files for every flow with a kit, server or log area (the kit always calls the server);
- **the flow itself:** its journey files, its section in the flow doc, its modes (captcha, viewport);
- **the lane:** its driver code and browser (Chrome major version [DEFAULT], since Chrome updates itself often; Safari and macOS version; iOS runtime, device type and Xcode version).

Where the files are read:

- **site:** the working tree, uncommitted and untracked files included. `package.json` and `pnpm-lock.yaml` are shared, minus the lines that pin the two kits.
- **kit and server:** the working tree of `~/repos/divelog-journeys`. The stack builds the server from it and links the kit from it, so a fix is tested before it is released. The link lives in the harness only: the pinned tag in `package.json` stays as it is. `@blog/kit` is one input: its locked commit.
- **content:** fixed test data, not the live log, so logging a dive or editing a post retests nothing [DEFAULT]. `e2e/journeys/content.lock` holds a commit of the content repo and one of the commons, and the run's copies are made from those. Move to newer data on purpose with `pnpm journeys content update`; then the changed areas (`posts/` and the log are separate) count as changed. Media: size and date of the files the pinned content uses.
- **config:** the journey compose and env files and the Dockerfiles are shared.
- Version stamps (`VERSION`, `version.ts`, version fields) are left out [DEFAULT]; the smoke test loads them.

## Flow map

`flow-map.yml` is written by hand: `/dive` and `/admin` are catch-all routes that pick a kit page at run time, and the server is Python, so no import graph links a flow to its code.

- `areas`: name, root and globs. Keep them coarse, per feature (`site-contact`, `kit-map`, `server-import`, `content-posts`). Set `routes: true` on areas that hold routes or API endpoints.
- `shared`: per root, what everything depends on (hooks, layouts, theme, build config, kit core and shell, server core and store, harness support).
- `ignore`: globs with a reason (unit tests, READMEs). The review agent checks each entry, and the final report lists them.
- `flows`: per flow ID its areas and lanes. `retired`: removed flows, with a date.

Every file in the site, kit, server and content trees must match an area, a shared list or `ignore`. A file that matches none is **unmapped**: every flow runs, and the report lists the file first, until it is mapped. A flow without a map entry always runs.

Cross-check: in every lane the harness records the routes each journey requests (in ios and safari from the site's log) and, from the server's access log, the API paths (most are called by the site, not the browser). A request served by an area the flow does not list makes the result not reusable and is reported as a map gap.

## Output

One line per flow and lane: `run` or `skip`, with the reason (`changed: kit-map (SiteMapView.svelte)`, `last result: failed`, `no result`, `expired`, `forced`, `smoke`, `unmapped: <file>`, `unchanged since <date>`). Then `docs-check`: the flows with a `routes` area that changed since their doc was last checked.

## State

`state.json` (path in `TEST-CYCLE.md`) is not committed: it depends on this Mac's browsers and on uncommitted work. Per flow and lane it holds the result, date, run id, the hash of each input and the versions tested (site, divelog and content commit with a dirty mark, browser). It also holds the open findings and the doc checks.

- `run` writes it once per lane, after the lane has finished, through a temporary file and a rename. A lock file stops a second cycle.
- Fingerprints are taken before the lane and again after it. If they differ, the results are recorded but not reusable.
- A missing or unreadable state, or one from another script version, means everything runs.
- An open finding stays until its flow and lane are tested again; the new result replaces it. Only Dennis closes one by hand: `pnpm journeys finding close <id> --reason <text>`.

## Tests of the script

On temporary git repos, at least: nothing changed; one site file; uncommitted and untracked files; kit changed in one area and in shared; worktree missing; server-only change; newer content without and with `content update`; harness helper; lane driver; browser version; last result not a clean pass; expiry; each flag; unmapped and ignored files; broken state; a change during a run.

## Status

`pnpm journeys status` runs nothing. It works out, from the state and the current fingerprints, and prints:

- setup stages finished, and cycles done;
- per lane in the goal: flows with a valid clean pass, to run, waiting for Dennis;
- the editors: per task of `EDITORS.md` the clean pass, action count and first-use result, and the open major problems from the design review;
- open bugs, open polish items, coverage exceptions;
- a last line `STATUS: MET`, `STATUS: WAITING` or `STATUS: OPEN`.

`MET` needs all of this: the setup is finished, the coverage check passes, no file is unmapped, every flow in the lanes of the goal has a valid clean pass, the smoke test passed on the current version, no bug is open, and the editors are done (`EDITORS.md`). First-use results and the design review are recorded with the fingerprint of the editor code and count only while it is unchanged. `WAITING` means that everything still missing waits for Dennis. Open polish items don't prevent `MET`.
