# One-time setup

Four stages. Read `SAFETY.md` first. A stage is finished when its review is done and its result is committed; print a short summary and go on. Skip finished stages.

## Stage 1: plan

Read the READMEs, `PRODUCT.md`, the `docs/` folders and the existing tests of the repos. Write a short plan for stages 2 to 4 in the log. Change nothing else.

## Stage 2: the process flows, docs only

Finished and reviewed on 2026-12-28: `01-visitor.md` to `07-editors.md`, with the journeys, their lanes and their test data. Go on with stage 3; correct a flow where the tests prove it wrong. The text below is what was asked.

Take the roles from the code and `PRODUCT.md`. At least:

1. **Professional visitor:** the front page (descent, depth gauge, reduced motion), who Dennis is, the contact form with its errors, privacy, `/go/` links.
2. **Reader:** a blog post or TIL note from search or a share, then a second one; feeds; the error page.
3. **Fellow diver:** find a site (search, map, region), read it (depth, entry, drawn map), see the dives there; a trip day by day; a dive with its computer profile; the public people, gear and region pages.
4. **Buddy:** sign a dive through an emailed link, without an account; used, expired and wrong links.
5. **Admin on a laptop:** sign in by emailed link and sign out; log a dive by hand; import Subsurface XML, Shearwater XML and Shearwater Cloud; drafts and publishing; edit and delete; the unsaved-changes guard; sites, including search in the commons and "near me"; draw, trace and seed a map; media; people, gear, regions and trips; mark as reviewed; pin a commons site; pull the log and the commons; the git commit each edit makes.
6. **Admin on an iPhone, in Safari (how Dennis uses it):** every admin task, on a small screen. Say per task whether it can be done there, and what gets in the way: the on-screen keyboard covering fields or buttons, file and photo pickers, date and number inputs, the map by touch, location. There is no offline mode, so describe what happens to an unsaved form when the connection drops, the session expires or the page reloads.

Proposing a site to the commons is a command-line tool, and there is no backup screen (the git remote is the backup). Describe both briefly; they get no browser test.

These lists come from a quick review. The code decides: add what is missing and correct what is wrong.

Describe the map editor and the route editor in most detail, with the tasks of `EDITORS.md` as flows.

For each role, write `docs/flows/<nn>-<role>.md` with one section per flow, headed by its ID (for example `03-4.2`). Each flow lists where it starts, its screens and actions, what the user sees at the end, its errors and empty states, and any differences on a phone or in Safari. Write what the code really does, with a file reference per flow. Put gaps and doubts in the log as open questions.

Then have the review agent check: is every route, action and named error covered? Can every admin action be done on a phone? Can a visitor or buddy reach something only the admin should?

Fix the docs. Then list which flows get a test in which lane. Prefer a few journeys that each cover several flows over one test per flow.

## Stage 3: harness and smoke test

**Lanes**

- **chrome:** desktop Chrome (`channel: "chrome"`), all acts except `60-admin-phone` and `70-editors`, which belong to the ios lane; the laptop version of both editors is part of `50-admin-desktop`.
- **safari:** real desktop Safari through safaridriver, short list. Playwright can't drive it, so port VoetLink's adapter.
- **ios:** Safari in the iOS Simulator, on the iPhone model named in the goal, or an iPhone 15 Pro if none is named. `60-admin-phone` and `70-editors` in full, plus the main journeys of the visitor, reader, diver and buddy. Port VoetLink's adapter. A step the adapter can't do for real (pinch, native pickers) goes on the manual checklist, marked as not tested, never as passed. The editor tasks need real touches (`EDITORS.md`).

The safari short list is the smoke test plus the most important journeys of each role, including one import with a file and one map view.

**Stack.** `e2e/journeys/compose.yml` already runs and is tested: site on `http://localhost:4500`, mail catcher (Mailpit) on `http://localhost:8525`, both behind a gateway, the containers without internet access. It uses released images; add building the site, kit and server from the working trees. Extend it rather than starting again.

**Mail.** The site sends three kinds of mail: the sign-in link, the request to a buddy to sign, and the contact form. All land in the mail catcher.

- Journeys read them with `e2e/journeys/support/mailpit.ts`: `waitForMail`, `extractLink`, `assertOnlyTestAddresses`, `deleteAllMail`.
- The addresses are `owner@example.org`, `buddy@example.org` and `contact@example.org`. Nobody in the real log has an email address, so give one buddy of a published dive in the copy `buddy@example.org`, or there is nothing to sign.
- `node e2e/journeys/mail-check.ts` sends and follows all three. Make it part of the smoke test: if it fails, the lanes don't start.
- The ios lane opens the mailed links in Safari on the simulator, as a real click from a mail app does. The mail catcher's own page is not a mail client: don't judge its looks.
- Also test what the user sees when mail can't be sent: stop the mail catcher for that one step.

**Sign-in:** request the link once per lane and reuse the session. Links expire after about 2 minutes, and requests are rate-limited.

**Captcha:** on for one contact form journey, off everywhere else.

**Checks on every page.** Make a table of which lanes can run each check, and say plainly what a lane can't see:

- console errors, CSP violations and third-party requests: in full in Chrome, as far as possible in Safari and iOS;
- serious and critical axe findings;
- one screenshot per page and lane, for the gallery.

Test once that `prefers-reduced-motion` stops the descent animation.

**Check this early:** the site sends `Permissions-Policy: geolocation=()` (`src/hooks.server.ts`), which probably breaks "use my location" in the admin. Confirm it in Chrome and in iOS Safari and record it as a finding. The fix, if confirmed, is `geolocation=(self)`.

**Commands.** Build `pnpm journeys preflight`, `select`, `run --lane <lane>`, `report`, `status`, `content update` and `finding close`, as `SAFETY.md`, `SELECTION.md` and `CYCLE.md` describe them. The selection script and its tests are part of this stage.

Done when `00-smoke` passes in every lane (safari only if the Mac is free; otherwise report it as blocked) and the selection tests pass.

## Stage 4: journeys and flow map

- **Acts:** `00-smoke` (the gate for each lane), `10-visitor`, `20-reader`, `30-diver`, `40-buddy`, `50-admin-desktop`, `60-admin-phone`, `70-editors` (ios lane, the tasks of `EDITORS.md`). Tag every test with its flow IDs.
- A coverage check fails when a flow ID has no test and no entry with a reason in `docs/flows/coverage-exceptions.md`. The review agent checks each exception, and the final report lists them all. A failing flow never gets one.
- Fill `flow-map.yml` for every flow and have it reviewed against the code.
- Write `docs/flows/manual-checklist.md` for Dennis to do on the real iPhone: pinch and pan on the map, switching apps, safe areas, the address bar resizing the page, back/forward cache, native date and file pickers.

Done when the coverage check passes, `pnpm journeys select --all` lists every flow with no unmapped file, and each journey has run at least once in Chrome, or in ios for the ios journeys. The first full run is a normal cycle (`CYCLE.md`).
