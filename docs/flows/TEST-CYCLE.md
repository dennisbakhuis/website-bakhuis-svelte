# Dive log journeys: start here

End-to-end tests of every process flow of the dive log site (the public site, /dive and its admin), per role, against a local stack on this Mac. A run collects and reports findings. It fixes nothing in the site, kit or server.

Dennis uses the site and its admin in Safari on an iPhone, so iOS Safari is a main lane. Lanes: desktop Chrome for everything a laptop does; iOS Safari for everything Dennis or a visitor does on a phone; real desktop Safari on a short list. Android, dev and prod are out of scope.

The work has a one-time setup (stages 1 to 4) and a cycle that is repeated. A cycle tests only what changed since the last clean pass and reuses the rest.

## Which file to read

| File           | When                                                                          |
| -------------- | ----------------------------------------------------------------------------- |
| `SAFETY.md`    | first, in every stage and cycle, and by every subagent                        |
| `SETUP.md`     | setup stages 1 to 4                                                           |
| `CYCLE.md`     | every repeat cycle                                                            |
| `SELECTION.md` | when building or changing the selection script, or when its output is unclear |
| `SUBAGENTS.md` | before starting a subagent                                                    |
| `GOALS.md`     | for Dennis: the /goal commands to paste                                       |

A repeat cycle needs this file, `SAFETY.md` and `CYCLE.md` only. Each rule is written in one file; the others point to it.

## Repos

- `~/repos/website-bakhuis-svelte`: the site. The journeys and `docs/flows/` live here. `PRODUCT.md` describes the users.
- `~/repos/divelog`: the server (FastAPI, uv), the kit (`@divelog/kit`) and `apps/reference`. Leave its existing e2e tests alone: they run against a stub backend, and the reference app has no front page, blog or contact form.
- `~/repos/website-bakhuis-content` (dives, sites, posts, maps), `~/repos/divelog-media` (media) and `~/repos/divelog-sites` (the commons): read-only sources for throwaway copies.
- `~/repos/voetlink-app`: read-only example. You may copy code from `frontend/e2e/journeys/support/`. Read `docs/e2e-device-lanes.md` first.

## Where things live

- Flows: `docs/flows/<nn>-<role>.md`, `coverage-exceptions.md`, `manual-checklist.md`.
- Harness: `e2e/journeys/` in the site repo, run as `pnpm journeys <command>`. Flow map: `e2e/journeys/flow-map.yml`.
- Recorded state: `~/.divelog/journey-state/state.json`, not committed (see `SELECTION.md`).
- Reports: `~/.divelog/journey-reports/<run-id>/`.

A new session knows nothing of earlier ones. Take facts from these files, the state and the last report, never from memory.

## Rules for every stage

- **Stops.** At a stop, end your message with a line `STOP <n>: <name>` and wait for Dennis. Do not start the next stage. If you cannot go on, end with `BLOCKED: <cause>`, what you tried and what you need. Both count as finished for a /goal.
- If a lane's driver still doesn't work after three different attempts, stop work on that lane, report what you found and carry on with the others.
- You may fix the harness, the journeys and the flow docs. Don't change the site, kit or server, and never hide a failure with retries or looser checks.
- Python: uv, numpy-style docstrings, no inline comments. Shell snippets for Dennis in fish.
- Setup is committed on the branch `feature/journeys`. A cycle tests the branch that is checked out; if that is `dev` or `main`, commit the cycle's doc and test changes on a new branch `journeys/<run-id>`. Use plain messages that explain why. No AI co-author lines or "generated with" footers in commits or PRs. Don't push or open a PR without asking.
- Ask before anything that touches dev, prod, the server, the real content repo or the public commons.
- Give times in Dutch local time.
