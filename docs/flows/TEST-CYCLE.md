# Dive log journeys: start here

End-to-end tests of every process flow of the dive log site (the public site, /dive and its admin), per role, against a local stack on this Mac. The work repeats: test, fix what is broken, test what the fixes touched, until every flow passes and the two map editors are a pleasure to use on an iPhone and a Mac (`EDITORS.md`).

Dennis uses the site and its admin in Safari on an iPhone, so iOS Safari is a main lane. Lanes: desktop Chrome for everything a laptop does; iOS Safari for everything Dennis or a visitor does on a phone; real desktop Safari on a short list. Android, dev and prod are out of scope.

One goal covers it all: a one-time setup (stages 1 to 4), then cycles of a test run followed by fixes. A run tests only what changed since the last clean pass and reuses the rest. Start each session with `pnpm journeys status` (if it exists) and go on from there.

## Which file to read

| File                | When                                                                          |
| ------------------- | ----------------------------------------------------------------------------- |
| `SAFETY.md`         | first, in every stage and cycle, and by every subagent                        |
| `SETUP.md`          | setup stages 1 to 4                                                           |
| `CYCLE.md`          | every cycle                                                                   |
| `FIXING.md`         | before fixing anything                                                        |
| `EDITORS.md`        | for the two map editors: from setup stage 2 on, and when improving them       |
| `SELECTION.md`      | when building or changing the selection script, or when its output is unclear |
| `SUBAGENTS.md`      | before starting a subagent                                                    |
| `EDITOR-JOBS.md`    | with `EDITORS.md`: every job the two editors must do                          |
| `EDITOR-OBJECTS.md` | with `EDITOR-JOBS.md`: the objects and marks                                  |
| `GOALS.md`          | for Dennis: the /goal commands to paste                                       |

A cycle needs this file, `SAFETY.md`, `CYCLE.md` and, once something is broken, `FIXING.md`. Each rule is written in one file; the others point to it.

## Repos

- `~/repos/website-bakhuis-svelte`: the site. The journeys and `docs/flows/` live here. `PRODUCT.md` describes the users.
- `~/repos/divelog`: the server (FastAPI, uv), the kit (`@divelog/kit`) and `apps/reference`. Never change this checkout: Dennis's own backend runs from it and reloads on every edit. Work in the git worktree `~/repos/divelog-journeys`, on the branch `feature/journeys`; it exists and already holds two privacy fixes. Leave its existing e2e tests alone: they run against a stub backend, and the reference app has no front page, blog or contact form.
- `~/repos/website-bakhuis-content` (dives, sites, posts, maps), `~/repos/divelog-media` (media) and `~/repos/divelog-sites` (the commons): read-only sources for throwaway copies.
- `~/repos/voetlink-app`: read-only example. You may copy code from `frontend/e2e/journeys/support/`. Read `docs/e2e-device-lanes.md` first.

## Where things live

- Flows: `docs/flows/<nn>-<role>.md`, `coverage-exceptions.md`, `manual-checklist.md`.
- Harness: `e2e/journeys/` in the site repo, run as `pnpm journeys <command>`. Flow map: `e2e/journeys/flow-map.yml`.
- Recorded state: `~/.divelog/journey-state/state.json`, not committed (see `SELECTION.md`).
- Reports: `~/.divelog/journey-reports/<run-id>/`.
- Log: `~/.divelog/journey-state/log.md`: per cycle the result, the choices you made and why, and what waits for Dennis. Not committed, because the site repo is public. Never commit a security finding either.

A new session knows nothing of earlier ones. Take facts from these files, the state and the last report, never from memory.

## Rules for every stage

- **Carry on without asking.** Stages and cycles follow each other. Where you would ask Dennis something, take the safest sensible choice, write it in the log and go on. Only what `FIXING.md` reserves for Dennis waits, and other work continues meanwhile.
- **The goal ends** in one of three ways. End the message with that line and the final report (`CYCLE.md`):
  - `GOAL MET`: `pnpm journeys status` says so;
  - `WAITING FOR DENNIS`: nothing is left that you may fix yourself;
  - `BLOCKED: <cause>`: you can't go on, or a limit in the goal is reached. Say what you tried and what you need.
- If a lane's driver still doesn't work after three different attempts, stop work on that lane, report what you found and carry on with the others.
- Never hide a failure with retries, looser checks, a removed test or a coverage exception.
- Python: uv, numpy-style docstrings, no inline comments. Shell snippets for Dennis in fish.
- Commit everything locally on `feature/journeys`, or the branch the goal names, in the site repo and in the divelog worktree, one subject per commit. Use plain messages that explain why. No AI co-author lines or "generated with" footers in commits or PRs. Never push, tag, release, merge or open a PR: Dennis does that after the goal.
- Don't touch dev, prod, the shared server, the real content repo or the public commons.
- Give times in Dutch local time.
