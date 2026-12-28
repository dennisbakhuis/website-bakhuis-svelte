/**
 * Proves that the stack's mail works before any journey depends on it:
 *
 *   JOURNEY_DIVE=<number> node e2e/journeys/mail-check.ts
 *
 * The three mails the site can send (sign-in link, buddy signing, contact form) must land
 * in the mail catcher, their links must work, and all go to example.org. JOURNEY_DIVE is a
 * dive in the throwaway copy whose buddy has the address buddy@example.org.
 */
import assert from 'node:assert/strict';
import {
  assertOnlyTestAddresses,
  deleteAllMail,
  extractLink,
  waitForMail,
} from './support/mailpit.ts';

const SITE = process.env.JOURNEY_SITE_URL ?? 'http://localhost:4500';
const DIVE = process.env.JOURNEY_DIVE;
assert(DIVE, 'set JOURNEY_DIVE');
assert(['localhost', '127.0.0.1'].includes(new URL(SITE).hostname), 'local stack only');

const post = (path: string, body: unknown, cookie = '') =>
  fetch(`${SITE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: SITE, cookie },
    body: JSON.stringify(body),
  });

await deleteAllMail();

let since = new Date();
const asked = await post('/api/v1/auth/magic-link', { email: 'owner@example.org' });
assert.equal(asked.status, 202);
const signIn = await waitForMail({ to: 'owner@example.org', subject: 'Sign in', since });
const signInLink = extractLink(signIn, /\/api\/v1\/auth\/verify/);
const token = new URL(signInLink).searchParams.get('token') ?? '';
/* fetch is no browser navigation, so the link shows a page whose button posts the token. */
const signInPage = await fetch(signInLink);
assert((await signInPage.text()).includes(token), 'opening the link offers the button');
const press = () =>
  fetch(`${SITE}/api/v1/auth/verify`, {
    method: 'POST',
    headers: { origin: SITE },
    body: new URLSearchParams({ token }),
    redirect: 'manual',
  });
const cookie = (await press()).headers.get('set-cookie')?.split(';')[0] ?? '';
const me = await fetch(`${SITE}/api/v1/auth/me`, { headers: { cookie } });
assert.equal(me.status, 200, 'the mailed link signs the owner in');
assert.equal((await press()).headers.get('set-cookie'), null, 'the link works once');
console.log('ok  sign-in link: arrives, signs in, works once');

since = new Date();
const requested = await post(
  `/api/v1/admin/dives/${DIVE}/sign-requests`,
  { people: null, resend: false },
  cookie,
);
assert.equal(requested.status, 200, await requested.text());
const invite = await waitForMail({ to: 'buddy@example.org', since });
const page = await fetch(extractLink(invite, new RegExp(`/dive/${DIVE}`)));
assert.equal(page.status, 200);
console.log('ok  buddy signing: arrives, its link opens the dive');

since = new Date();
const form = new URLSearchParams({
  name: 'Test Visitor',
  email: 'visitor@example.org',
  message: 'A test message from the journey stack.',
  website: '',
  capToken: 'captcha-is-off',
});
const sent = await fetch(`${SITE}/contact`, {
  method: 'POST',
  headers: { origin: SITE, accept: 'application/json', 'x-sveltekit-action': 'true' },
  body: form,
});
assert.equal(((await sent.json()) as { type: string }).type, 'success');
const contact = await waitForMail({ to: 'contact@example.org', since });
assert(contact.Text.includes('A test message from the journey stack.'));
console.log('ok  contact form: arrives with its message');

console.log(`ok  all ${await assertOnlyTestAddresses()} mails went to example.org only`);
