# Safety rules

These apply to every stage, every cycle and every subagent. A broken rule ends the run.

## Nothing leaves this Mac

- Never send test traffic to dennisbakhuis.nl or dev.dennisbakhuis.nl. On 2026-12-27 a fast page comparison got this network banned by the server's crawl protection, which cut off every site on it. Assume it can happen again.
- If Dennis later asks for a dev check, propose it separately first. Count requests, not page visits (one page makes several), reuse VoetLink's `refusalGuard.ts`, use one worker and no retries, and keep tests that provoke 4xx responses local. Never work around a ban.
- Give the site and server containers no internet access, so a forgotten call fails instead of leaving; preflight proves it.
- Stub Overpass (the site map tool calls public servers). If that needs a change to the server's code, propose a coverage exception instead. Leave `UMAMI_API_URL` and all S3 settings empty.
- Send all mail, from the site and from the server, to the stack's own mail catcher, never to another one. Asking a buddy to sign a dive mails the address in the data, so replace every email address in the copy with an `@example.org` one. End each lane with `assertOnlyTestAddresses()`; a mail to anyone else is a bug and ends the run.

## Nothing touches the real data

- The server pushes to git by itself after every commit, and git is on by default. For each run, make fresh copies of the content, media, commons and state. In the content and commons copies, replace `origin` with a local bare repo.
- Before the server starts, `pnpm journeys preflight` must check that every remote is a local path, that every mount points inside the run's own folder, and that no real `.env` is loaded. If a check fails, the run stops.
- Only then set `GIT_ENABLED=true` and `COMMONS_GIT_ENABLED=true`, so the commit, push and pull flows can be tested against the bare repos.

## Nothing gets in the way of Dennis's own work

- Use a separate compose project, `divelog-journeys`, with the site, server and mail catcher in containers and its own ports. Never use 8300, 8325, 1325 or 5373, nor VoetLink's 8025 and 1025, and never stop containers or processes you didn't start.
- Use your own simulator, "Divelog test iPhone" (create it if it is missing). Touch no other simulator, and don't run a device lane while a VoetLink journey run is going.
- Safari must stay in front during the safari lane. Run that lane only when Dennis has said the Mac is free.
- Only one stack and one lane run at a time.
- Never print secrets. Each run cleans up its own containers, copies and simulator state, and shuts down the simulator and the stack when it ends.
