# Writing a journey

What and why: `docs/flows/TEST-CYCLE.md`. This page is about writing an act in `acts/`.

- Run against the stack that is up: `pnpm journeys try --lane chrome 30-diver` (or `--lane ios`; one phone, so it waits its turn). Words after `--` go to Playwright: `pnpm journeys try --lane chrome -- 30-diver -g 'part of a title'`. Nothing is recorded. Only the lead starts or stops the stack.
- `support/journey.ts` gives `test`, `expect` and the fixtures `device` (`page`, `hand`, `signIn`, `signedOut`, `upload`, `offline`, `rotate`) and `journey` (`step`, `look`, `expectErrors`, `note`, `count`). Read it and `acts/00-smoke.spec.ts` first.
- Title and tags are plain literals on the test itself: `{ tag: ['@03-2.1', '@skip:ios'] }`. The selection script reads them as text: no constants, spreads or tags on a `describe`.
- Start every journey with `device.signIn()` or `device.signedOut()`. Tests of one act run in order, but each makes its own data and passes on its own and when repeated. Give data you make a unique name, for example with `Date.now()`.
- `journey.look('name')` once per page or clearly different state: it takes the screenshot and runs axe and the width check.
- Check what the person sees and, after a save, what is stored (`ownerApi` in `support/device/session.ts`). A step that only clicks proves nothing.
- On ios the page is an adapter: no `waitForResponse`, `route`, `hover`, `dragTo`, `frameLocator`. Use `device.hand` for real touches: it needs the target on the screen, so scroll first.
- Mail: `support/mailpit.ts`. Never call another host.
- A product bug stays a failing journey. Don't work around it, don't loosen the check and don't wrap it in a retry; report it with the steps to repeat it and the code that causes it.
