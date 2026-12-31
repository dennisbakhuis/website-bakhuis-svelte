import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { extractLink, waitForMail } from '../mailpit.ts';
import { OWNER, runDir, SITE_URL } from '../paths.ts';

/** The owner's session, asked for once per lane: links expire fast and requests are rate-limited. */

interface Cookie {
  name: string;
  value: string;
}

const file = (lane: string) => path.join(runDir(), `session-${lane}.json`);

export function savedSession(lane: string): Cookie | undefined {
  return existsSync(file(lane))
    ? (JSON.parse(readFileSync(file(lane), 'utf8')) as Cookie)
    : undefined;
}

export function saveSession(lane: string, cookie: Cookie): void {
  writeFileSync(file(lane), JSON.stringify(cookie), { mode: 0o600 });
}

/** Ask for a sign-in link and return it from the mail catcher. */
export async function mailedSignInLink(): Promise<string> {
  const since = new Date();
  const asked = await fetch(`${SITE_URL}/api/v1/auth/magic-link`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: SITE_URL },
    body: JSON.stringify({ email: OWNER }),
  });
  if (asked.status !== 202) throw new Error(`the sign-in request was answered ${asked.status}`);
  return extractLink(
    await waitForMail({ to: OWNER, subject: 'Sign in', since }),
    /\/api\/v1\/auth\/verify/,
  );
}

/** Trade a mailed link for the session cookie, as the link's own page does. */
export async function sessionFromLink(link: string): Promise<Cookie> {
  const answer = await fetch(`${SITE_URL}/api/v1/auth/verify`, {
    method: 'POST',
    headers: { origin: SITE_URL },
    body: new URLSearchParams({ token: new URL(link).searchParams.get('token') ?? '' }),
    redirect: 'manual',
  });
  const [pair] = (answer.headers.get('set-cookie') ?? '').split(';');
  const at = pair!.indexOf('=');
  if (at < 1) throw new Error('the mailed link gave no session');
  return { name: pair!.slice(0, at), value: pair!.slice(at + 1) };
}

export async function sessionWorks(cookie: Cookie): Promise<boolean> {
  const me = await fetch(`${SITE_URL}/api/v1/auth/me`, {
    headers: { cookie: `${cookie.name}=${cookie.value}` },
  });
  return me.status === 200;
}

/** The lane's session; made when there is none or it ended. */
export async function ownerSession(lane: string): Promise<Cookie> {
  const saved = savedSession(lane);
  if (saved && (await sessionWorks(saved))) return saved;
  const fresh = await sessionFromLink(await mailedSignInLink());
  saveSession(lane, fresh);
  return fresh;
}

/** API calls as the owner, to set up or check data beside the browser. */
export async function ownerApi(
  lane: string,
  method: string,
  pathname: string,
  body?: unknown,
): Promise<{ status: number; json: unknown }> {
  const session = await ownerSession(lane);
  const answer = await fetch(`${SITE_URL}${pathname}`, {
    method,
    headers: {
      cookie: `${session.name}=${session.value}`,
      origin: SITE_URL,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await answer.text();
  let json: unknown = text;
  try {
    json = JSON.parse(text);
  } catch {
    /* an error page or an empty body: the caller gets the text */
  }
  return { status: answer.status, json };
}

export async function clearStorage(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}
